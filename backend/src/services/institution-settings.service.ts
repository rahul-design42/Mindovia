import Institution from '../models/Institution';
import AuditLog from '../models/AuditLog';
import ApiError from '../utils/ApiError';

export class InstitutionSettingsService {
  static async updateSettings(institutionId: string, data: any, userId: string) {
    const institution = await Institution.findById(institutionId);
    if (!institution) throw new ApiError(404, 'Institution not found');

    // Extract root level properties
    const { name, description, logo, banner, website, email, phone, address, timezone, academicSession, studentJoining, teacherJoining, teachersCanInvite, visibility, showClasses, childChat } = data;

    if (name) institution.name = name;
    if (description) institution.description = description;
    if (logo) institution.logo = logo;
    if (banner) institution.banner = banner;
    if (website) institution.website = website;
    if (email) institution.email = email;
    if (phone) institution.phone = phone;
    if (address) institution.address = address;

    if (!institution.settings) institution.settings = {};
    if (timezone) institution.settings.timezone = timezone;
    if (studentJoining) institution.settings.studentJoining = studentJoining;
    if (typeof teachersCanInvite === 'boolean') institution.settings.teachersCanInvite = teachersCanInvite;
    if (teacherJoining) institution.settings.teacherJoining = teacherJoining;
    // Public: anyone can find it and ask to join. Private: only with a code.
    if (visibility === 'Public' || visibility === 'Private') institution.settings.visibility = visibility;
    if (typeof showClasses === 'boolean') institution.settings.showClasses = showClasses;

    if (typeof childChat === 'boolean') institution.settings.childChat = childChat;

    await institution.save();

    await AuditLog.create({
      institutionId,
      userId,
      action: 'UPDATE_SETTINGS',
      details: { updatedFields: Object.keys(data) }
    });

    return institution;
  }
}
