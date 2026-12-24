import mongoose from 'mongoose';
import InstitutionJoinRequest from '../models/InstitutionJoinRequest';
import InstitutionMember from '../models/InstitutionMember';
import Institution from '../models/Institution';
import User from '../models/User';
import AuditLog from '../models/AuditLog';
import ApiError from '../utils/ApiError';
import { renderEmail, sendMail } from '../utils/mailer';
import { NotifyService } from './notify.service';

const same = (a: unknown, b: unknown) => String(a) === String(b);

/**
 * Join requests.
 *
 * A student's request needs one yes, from the institution they asked to join.
 * A teacher who already teaches somewhere needs a yes from there too: the request carries one
 * "consent" per institution where the person is staff (Teacher or Institution Admin, not Owner,
 * so a teacher's own space never has to agree with itself). The person joins when the new
 * institution and every consent have said yes, in any order. One no ends the request.
 */
export class MembershipApprovalService {
  /** Institutions where this person is staff today, other than the one they are asking to join. */
  static async teachingAt(userId: unknown, except: unknown): Promise<string[]> {
    const rows = await InstitutionMember.find({
      userId, status: 'Active', role: { $in: ['Teacher', 'Institution Admin'] }, institutionId: { $ne: except }
    }).select('institutionId');
    return rows.map((r: any) => String(r.institutionId));
  }

  /**
   * Makes the consents match where the person teaches now: answers already given are kept,
   * places they have since left are dropped, places they have since joined are added.
   */
  static async syncConsents(request: any): Promise<string[]> {
    if (request.role !== 'Teacher') return [];
    const needed = await MembershipApprovalService.teachingAt(request.user, request.institution);
    const kept = (request.consents || []).filter((c: any) => needed.includes(String(c.institution)));
    const added = needed.filter((id) => !kept.some((c: any) => same(c.institution, id)));
    request.consents = [...kept, ...added.map((id) => ({ institution: id, status: 'Pending' }))];
    return added;
  }

  /** Lets the person in once everyone has said yes. Returns the new member, or null if someone is still to answer. */
  static async finishIfReady(request: any, approverId: unknown) {
    if (request.status !== 'Pending') return null;
    await MembershipApprovalService.syncConsents(request);
    const ready = request.targetApproved && request.consents.every((c: any) => c.status === 'Approved');
    if (!ready) {
      await request.save();
      return null;
    }
    // Claimed in one step, so two admins answering at the same moment cannot both let the person in.
    const claimed = await InstitutionJoinRequest.findOneAndUpdate(
      { _id: request._id, status: 'Pending' }, { status: 'Approved', targetApproved: true, consents: request.consents }
    );
    if (!claimed) return null;
    request.status = 'Approved';
    const member = await InstitutionMember.create({
      institutionId: request.institution, userId: request.user, role: request.role, status: 'Active'
    });
    await AuditLog.create({
      institutionId: request.institution, userId: approverId, action: 'APPROVE_JOIN_REQUEST',
      targetId: request.user, targetType: 'User', details: { role: request.role }
    });
    // Asked with a class code: they go straight into that class.
    if (request.classId && request.role === 'Student') {
      const Class = require('../models/Class').default;
      await Class.updateOne({ _id: request.classId, institutionId: request.institution }, { $addToSet: { students: request.user } });
    }
    const joined = await Institution.findById(request.institution).select('name');
    await NotifyService.send([request.user], {
      kind: 'membership', title: `You are in ${joined?.name ?? 'the institution'}`, body: `As a ${String(request.role).toLowerCase()}`,
      screen: 'space', params: { id: String(request.institution) }
    });
    const { AssignmentService } = require('./assignment.service');
    await AssignmentService.evaluateAndAssign(member._id);
    // The person now teaches here as well, so their other open requests need this institution's yes.
    if (request.role === 'Teacher') await MembershipApprovalService.recheck(request.user, approverId);
    return member;
  }

  /** Run when where a person teaches has changed (joined, left, removed, role changed). */
  static async recheck(userId: unknown, actorId: unknown) {
    const open = await InstitutionJoinRequest.find({ user: userId, role: 'Teacher', status: 'Pending' });
    for (const request of open) await MembershipApprovalService.finishIfReady(request, actorId);
  }

  /** A new request. Tells the institutions that also have to agree. */
  static async createRequest(institution: any, userId: string, role: string, submittedData: unknown, classId?: unknown) {
    const request = new InstitutionJoinRequest({ institution: institution._id, user: userId, role, submittedData, classId });
    const asked = await MembershipApprovalService.syncConsents(request);
    try {
      await request.save();
    } catch (e: any) {
      if (e?.code === 11000) throw new ApiError(400, 'You already asked to join. An admin has to answer.');
      throw e;
    }
    const asker = await User.findById(userId).select('displayName');
    for (const place of [institution._id, ...asked]) {
      await NotifyService.send(await NotifyService.membersOf(place, { permission: 'requests' }), {
        kind: 'request', title: `${asker?.displayName ?? 'Someone'} asked to join`,
        body: String(place) === String(institution._id) ? `As a ${role.toLowerCase()} at ${institution.name}` : `They teach with you and want to teach at ${institution.name} too`,
        screen: 'spaceSection', params: { id: String(place), part: 'People' }
      }, userId);
    }
    if (asked.length) {
      const [person, places] = await Promise.all([
        User.findById(userId).select('displayName'),
        Institution.find({ _id: { $in: asked } }).select('name ownerId')
      ]);
      const owners = await User.find({ _id: { $in: places.map((p: any) => p.ownerId) } }).select('email');
      for (const place of places) {
        const owner = owners.find((o: any) => same(o._id, place.ownerId));
        if (!owner) continue;
        const who = person?.displayName ?? 'A teacher';
        sendMail(
          owner.email,
          'A teacher asked to teach at another institution',
          `${who} teaches at ${place.name} and has asked to also teach at ${institution.name}.\n\nThey can join only if you allow it. Open People, then Requests, in Mindoviaa to answer.`,
          renderEmail({
            eyebrow: 'Join Request',
            eyebrowBg: '#D6BCFA',
            heading: 'Cross-institution teaching request',
            intro: `${who} currently teaches at ${place.name} and has asked to also teach at another institution.`,
            calloutLabel: 'Requested institution',
            calloutText: `${place.name} → ${institution.name}`,
            calloutBg: '#F3E8FF',
            note: 'They can only join if you allow it. Open Mindoviaa → People → Requests to approve or decline.'
          })
        ).catch(() => {});
      }
    }
    return request;
  }

  /** Names of everyone who still has to say yes to a request. */
  static async waitingFor(request: any): Promise<string[]> {
    const ids = [
      ...(request.targetApproved ? [] : [request.institution?._id ?? request.institution]),
      ...(request.consents || []).filter((c: any) => c.status === 'Pending').map((c: any) => c.institution)
    ];
    if (!ids.length) return [];
    const places = await Institution.find({ _id: { $in: ids } }).select('name');
    return ids.map((id) => places.find((p: any) => same(p._id, id))?.name).filter(Boolean) as string[];
  }

  /** What an institution's admins have to answer: people asking to join, and their own teachers asking to teach elsewhere. */
  static async getPendingRequests(institutionId: string) {
    const id = new mongoose.Types.ObjectId(institutionId);
    const requests = await InstitutionJoinRequest.find({
      status: 'Pending', $or: [{ institution: id }, { consents: { $elemMatch: { institution: id, status: 'Pending' } } }]
    }).sort({ createdAt: 1 }).populate('user', 'displayName username avatar').populate('institution', 'name').populate('classId', 'name');
    return Promise.all(requests.map(async (r: any) => {
      const joining = same(r.institution?._id, id);
      return {
        _id: r._id, role: r.role, createdAt: r.createdAt, user: r.user,
        kind: joining ? 'join' : 'consent',
        // Asked with a class code: the class they go into.
        className: joining ? r.classId?.name ?? '' : '',
        // For a consent: where the teacher wants to go.
        elsewhere: joining ? undefined : r.institution?.name,
        // For a join: true once this institution has said yes and others are still to answer.
        answered: joining ? !!r.targetApproved : false,
        waitingFor: joining ? (await MembershipApprovalService.waitingFor(r)).filter((n) => n !== r.institution?.name) : []
      };
    }));
  }

  /** How many requests still need this institution's answer, and since when. */
  static needsAnswer(institutionId: string) {
    const id = new mongoose.Types.ObjectId(institutionId);
    return {
      status: 'Pending',
      $or: [{ institution: id, targetApproved: { $ne: true } }, { consents: { $elemMatch: { institution: id, status: 'Pending' } } }]
    };
  }

  private static async open(requestId: string, institutionId: string) {
    if (!mongoose.isValidObjectId(requestId)) throw new ApiError(404, 'Request not found');
    const request = await InstitutionJoinRequest.findById(requestId);
    const consent = request?.consents?.find((c: any) => same(c.institution, institutionId));
    const joining = !!request && same(request.institution, institutionId);
    if (!request || (!joining && !consent)) throw new ApiError(404, 'Request not found');
    if (request.status !== 'Pending') throw new ApiError(400, 'Request already processed');
    return { request, consent, joining };
  }

  /** A yes from the institution being joined, or from one where the teacher already works. */
  static async approveRequest(requestId: string, institutionId: string, approverId: string) {
    const { request, consent, joining } = await MembershipApprovalService.open(requestId, institutionId);
    if (joining) request.targetApproved = true;
    else {
      if (consent.status !== 'Pending') throw new ApiError(400, 'Request already processed');
      consent.status = 'Approved';
      consent.decidedAt = new Date();
      await AuditLog.create({
        institutionId, userId: approverId, action: 'ALLOW_TEACH_ELSEWHERE', targetId: request.user, targetType: 'User',
        details: { institution: request.institution }
      });
    }
    const member = await MembershipApprovalService.finishIfReady(request, approverId);
    return { joined: !!member, waitingFor: member ? [] : await MembershipApprovalService.waitingFor(request) };
  }

  /** A no from either side ends the request. */
  static async rejectRequest(requestId: string, institutionId: string, approverId: string) {
    const { request, consent, joining } = await MembershipApprovalService.open(requestId, institutionId);
    if (!joining) {
      consent.status = 'Rejected';
      consent.decidedAt = new Date();
    }
    request.status = 'Rejected';
    await request.save();
    const refused = await Institution.findById(request.institution).select('name');
    await NotifyService.send([request.user], {
      kind: 'membership', title: `${refused?.name ?? 'The institution'} did not accept your request`, screen: 'joinCode'
    });
    await AuditLog.create({
      institutionId, userId: approverId, action: joining ? 'REJECT_JOIN_REQUEST' : 'REFUSE_TEACH_ELSEWHERE',
      targetId: request.user, targetType: 'User', details: joining ? undefined : { institution: request.institution }
    });
    return request;
  }
}
