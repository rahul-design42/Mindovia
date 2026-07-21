import Class from '../models/Class';
import AuditLog from '../models/AuditLog';
import ApiError from '../utils/ApiError';
import crypto from 'crypto';

export class ClassManagementService {
  static async createClass(institutionId: string, data: any, userId: string) {
    const inviteLink = `PW-C-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const newClass = new Class({
      ...data,
      institutionId,
      inviteLink
    });
    
    await newClass.save();
    
    await AuditLog.create({
      institutionId,
      userId,
      action: 'CREATE_CLASS',
      targetId: newClass._id,
      targetType: 'Class',
      details: { name: newClass.name }
    });

    return newClass;
  }

  static async updateClass(classId: string, institutionId: string, data: any, userId: string) {
    const cls = await Class.findOneAndUpdate(
      { _id: classId, institutionId },
      { $set: data },
      { new: true }
    );
    if (!cls) throw new ApiError(404, 'Class not found');
    
    await AuditLog.create({
      institutionId,
      userId,
      action: 'UPDATE_CLASS',
      targetId: classId,
      targetType: 'Class'
    });

    return cls;
  }

  static async deleteEmptyClass(classId: string, institutionId: string, userId: string) {
    const cls = await Class.findOne({ _id: classId, institutionId });
    if (!cls) throw new ApiError(404, 'Class not found');
    if (cls.students && cls.students.length > 0) {
      throw new ApiError(400, 'Cannot delete a class that has enrolled students. Archive it instead.');
    }
    
    await cls.deleteOne();
    
    await AuditLog.create({
      institutionId,
      userId,
      action: 'DELETE_CLASS',
      targetId: classId,
      targetType: 'Class',
      details: { name: cls.name }
    });
    
    return true;
  }
}
