import { DATA_SOURCE } from '@/config/environment';
import { announcementApiService } from '@/services/api/announcementApiService';
import { assignmentApiService } from '@/services/api/assignmentApiService';
import { attendanceApiService } from '@/services/api/attendanceApiService';
import { timetableApiService } from '@/services/api/timetableApiService';
import { authApiService } from '@/services/api/authApiService';
import { behaviourApiService } from '@/services/api/behaviourApiService';
import { chatApiService } from '@/services/api/chatApiService';
import { examApiService } from '@/services/api/examApiService';
import { feeApiService } from '@/services/api/feeApiService';
import { holidayApiService } from '@/services/api/holidayApiService';
import { leaveApiService } from '@/services/api/leaveApiService';
import { libraryApiService } from '@/services/api/libraryApiService';
import { menuApiService } from '@/services/api/menuApiService';
import { notificationApiService } from '@/services/api/notificationApiService';
import { popupApiService } from '@/services/api/popupApiService';
import { profileApiService } from '@/services/api/profileApiService';
import { splashApiService } from '@/services/api/splashApiService';
import {
  chatErpApi,
  parentErpApi,
  studentErpApi,
  teacherErpApi,
} from '@/services/api/erpApiService';
import { attendanceMockService } from '@/services/mock/attendanceMockService';
import { authMockService } from '@/services/mock/authMockService';
import { dashboardMockService } from '@/services/mock/dashboardMockService';
import { examinationMockService } from '@/services/mock/examinationMockService';
import { feeMockService } from '@/services/mock/feeMockService';
import { homeworkMockService } from '@/services/mock/homeworkMockService';
import { menuMockService } from '@/services/mock/menuMockService';
import { notificationMockService } from '@/services/mock/notificationMockService';
import { parentMockService } from '@/services/mock/parentMockService';
import { studentMockService } from '@/services/mock/studentMockService';
import { teacherMockService } from '@/services/mock/teacherMockService';
import { timetableMockService } from '@/services/mock/timetableMockService';
import { userMockService } from '@/services/mock/userMockService';

export const authService = DATA_SOURCE === 'API' ? authApiService : authMockService;
export const userService = userMockService;
export const menuService = DATA_SOURCE === 'API' ? menuApiService : menuMockService;
export const dashboardService = dashboardMockService;
export const studentService = studentMockService;
export const teacherService = teacherMockService;
export const parentService = parentMockService;
export const attendanceService = attendanceMockService;
export const feeService = feeMockService;
export const homeworkService = homeworkMockService;
export const timetableService = timetableMockService;
export const examinationService = examinationMockService;
export const notificationService = notificationMockService;

export const erpApi = {
  auth: authApiService,
  student: studentErpApi,
  parent: parentErpApi,
  teacher: teacherErpApi,
  chat: chatApiService,
  attendance: attendanceApiService,
  assignments: assignmentApiService,
  timetable: timetableApiService,
  fees: feeApiService,
  announcements: announcementApiService,
  notifications: notificationApiService,
  holidays: holidayApiService,
  profile: profileApiService,
  exams: examApiService,
  library: libraryApiService,
  behaviour: behaviourApiService,
  leave: leaveApiService,
  popups: popupApiService,
  splash: splashApiService,
};
