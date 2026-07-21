import AcademicCalendar from '../models/AcademicCalendar';
import AuditLog from '../models/AuditLog';
import ApiError from '../utils/ApiError';

export class AcademicCalendarService {
  static async createEvent(institutionId: string, data: any, userId: string) {
    const event = new AcademicCalendar({
      ...data,
      institutionId,
      createdBy: userId
    });
    
    await event.save();
    
    await AuditLog.create({
      institutionId,
      userId,
      action: 'CREATE_CALENDAR_EVENT',
      targetId: event._id,
      targetType: 'Event',
      details: { title: event.title }
    });

    return event;
  }

  static async getEvents(institutionId: string, userRole: string, userClasses: string[]) {
    let query: any = { institutionId };
    
    if (userRole === 'Student') {
        query.visibility = { $in: ['Institution-wide', 'Students-only', 'Specific-Classes'] };
        // If specific classes, needs to match student's enrolled classes
        // Further filtering can be applied in memory or complex query
    } else if (userRole === 'Teacher') {
        query.visibility = { $in: ['Institution-wide', 'Teachers-only', 'Specific-Classes'] };
    }
    
    return AcademicCalendar.find(query).sort({ date: 1 });
  }

  static async deleteEvent(eventId: string, institutionId: string, userId: string) {
    const event = await AcademicCalendar.findOneAndDelete({ _id: eventId, institutionId });
    if (!event) throw new ApiError(404, 'Event not found');
    
    await AuditLog.create({
      institutionId,
      userId,
      action: 'DELETE_CALENDAR_EVENT',
      targetId: eventId,
      targetType: 'Event',
      details: { title: event.title }
    });
    
    return true;
  }
}
