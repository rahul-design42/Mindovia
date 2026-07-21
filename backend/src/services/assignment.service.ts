import ClassAssignmentRule from '../models/ClassAssignmentRule';
import ClassMember from '../models/ClassMember';
import InstitutionMember from '../models/InstitutionMember';
import InstitutionJoinRequest from '../models/InstitutionJoinRequest';

export class AssignmentService {
  static async evaluateAndAssign(memberId: string) {
    const member = await InstitutionMember.findById(memberId);
    if (!member) return;

    // We need to fetch the original request to get the submittedData
    const request = await InstitutionJoinRequest.findOne({
      institution: member.institutionId,
      user: member.userId,
      status: 'Approved'
    }).sort({ createdAt: -1 });

    if (!request || !request.submittedData) return;
    const submittedData = request.submittedData as any; // Map or Object

    // Fetch active rules for this role
    const rules = await ClassAssignmentRule.find({
      institutionId: member.institutionId,
      role: member.role,
      isActive: true
    });

    for (const rule of rules) {
      let matched = true;
      for (const cond of rule.conditions) {
        const value = typeof submittedData.get === 'function' ? submittedData.get(cond.field) : submittedData[cond.field];
        if (!value) {
            matched = false;
            break;
        }

        switch (cond.operator) {
            case 'equals':
                if (value != cond.value) matched = false;
                break;
            case 'not_equals':
                if (value == cond.value) matched = false;
                break;
            case 'contains':
                if (!String(value).includes(String(cond.value))) matched = false;
                break;
            case 'between':
                if (Array.isArray(cond.value) && cond.value.length === 2) {
                    const numVal = Number(value);
                    if (numVal < cond.value[0] || numVal > cond.value[1]) matched = false;
                }
                break;
            case 'in':
                if (Array.isArray(cond.value)) {
                    if (!cond.value.includes(value)) matched = false;
                }
                break;
        }
        if (!matched) break;
      }

      if (matched) {
        // Enroll member in class
        await ClassMember.findOneAndUpdate(
          { classId: rule.targetClassId, userId: member.userId },
          { 
            classId: rule.targetClassId,
            userId: member.userId,
            institutionId: member.institutionId,
            role: member.role,
            assignmentRuleId: rule._id,
            status: 'Active'
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      }
    }
  }
}
