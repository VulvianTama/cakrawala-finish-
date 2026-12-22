import { Hono } from "hono";
import { handle } from "hono/vercel";
import { createDemoApp, isDemoMode } from "../../../lib/demo-mode.js";

import * as attendanceController from "../../../apis/controllers/attendance.controller.js";
import * as authController from "../../../apis/controllers/auth.controller.js";
import * as dashboardController from "../../../apis/controllers/dashboard.controller.js";
import * as groupController from "../../../apis/controllers/group.controller.js";
import * as notificationController from "../../../apis/controllers/notification.controller.js";
import * as officeController from "../../../apis/controllers/office.controller.js";
import * as settingsController from "../../../apis/controllers/settings.controller.js";
import * as storageController from "../../../apis/controllers/storage.controller.js";
import * as userController from "../../../apis/controllers/user.controller.js";

import {
  authMiddleware,
  requireStudent,
  requireTeacher,
} from "../../../apis/middlewares/auth.middleware.js";
import { validate } from "../../../apis/middlewares/validator.middleware.js";

import {
  CreateGroupSchema,
  CreateOfficeSchema,
  CreateStudentSchema,
  CreateTeacherSchema,
  EndPklSchema,
  GenerateLetterSchema,
  JoinLeaveMentorSchema,
  LoginSchema,
  PaginationQuerySchema,
  ReportNonAcceptanceSchema,
  SubmitAbsenceSchema,
  SubmitAttendanceSchema,
  SubscribePushSchema,
  UpdateAbsenceSchema,
  UpdateGroupSchema,
  UpdateOfficeSchema,
  UpdateSettingsSchema,
  UploadAcceptanceProofSchema,
  VerifyOfficeSchema,
} from "../../../apis/validators/index.js";

const app = new Hono().basePath("/api");

// Global not found handler
app.notFound((c) => {
  return c.json(
    {
      error: {
        status: 404,
        message: "Endpoint not found",
      },
    },
    404,
  );
});

// Global error handler
app.onError((err, c) => {
  console.error("API Error:", err);
  return c.json(
    {
      error: {
        status: 500,
        message: err.message || "Internal server error",
      },
    },
    500,
  );
});

// -------------------------------------------------------------
// 1. Auth Routes (/api/auth)
// -------------------------------------------------------------
const auth = new Hono();
auth.post("/login", validate("json", LoginSchema), authController.login);
auth.post("/logout", authMiddleware, authController.logout);
auth.post("/logout-all", authMiddleware, authController.logoutAll);
auth.get("/me", authMiddleware, authController.me);

app.route("/auth", auth);

// -------------------------------------------------------------
// 2. Users Routes (/api/students & /api/teachers)
// -------------------------------------------------------------
const students = new Hono();
students.get(
  "/",
  authMiddleware,
  validate("query", PaginationQuerySchema),
  userController.listStudents,
);
students.post(
  "/",
  authMiddleware,
  requireTeacher,
  validate("json", CreateStudentSchema),
  userController.createStudent,
);
students.post(
  "/batch",
  authMiddleware,
  requireTeacher,
  userController.batchImportStudents,
);
students.get("/:id", authMiddleware, userController.getUserById);
students.patch("/:id", authMiddleware, userController.updateUser);
students.delete(
  "/:id",
  authMiddleware,
  requireTeacher,
  userController.deleteUser,
);

const teachers = new Hono();
teachers.get(
  "/",
  authMiddleware,
  requireTeacher,
  validate("query", PaginationQuerySchema),
  userController.listTeachers,
);
teachers.post(
  "/",
  authMiddleware,
  requireTeacher,
  validate("json", CreateTeacherSchema),
  userController.createTeacher,
);
teachers.post(
  "/batch",
  authMiddleware,
  requireTeacher,
  userController.batchImportTeachers,
);
teachers.get(
  "/:id",
  authMiddleware,
  requireTeacher,
  userController.getUserById,
);
teachers.patch("/:id", authMiddleware, userController.updateUser);
teachers.delete(
  "/:id",
  authMiddleware,
  requireTeacher,
  userController.deleteUser,
);

app.route("/students", students);
app.route("/teachers", teachers);

// -------------------------------------------------------------
// 3. Offices Routes (/api/offices)
// -------------------------------------------------------------
const offices = new Hono();
offices.get(
  "/",
  authMiddleware,
  validate("query", PaginationQuerySchema),
  officeController.listOffices,
);
offices.post(
  "/",
  authMiddleware,
  validate("json", CreateOfficeSchema),
  officeController.createOffice,
);
offices.get("/:id", authMiddleware, officeController.getOfficeById);
offices.patch(
  "/:id",
  authMiddleware,
  requireTeacher,
  validate("json", UpdateOfficeSchema),
  officeController.updateOffice,
);
offices.delete(
  "/:id",
  authMiddleware,
  requireTeacher,
  officeController.deleteOffice,
);
offices.patch(
  "/:id/verify",
  authMiddleware,
  requireTeacher,
  validate("json", VerifyOfficeSchema),
  officeController.verifyOffice,
);
offices.post(
  "/batch",
  authMiddleware,
  requireTeacher,
  officeController.batchImportOffices,
);

app.route("/offices", offices);

// -------------------------------------------------------------
// 4. Groups Routes (/api/groups)
// -------------------------------------------------------------
const groups = new Hono();
groups.get(
  "/",
  authMiddleware,
  validate("query", PaginationQuerySchema),
  groupController.listGroups,
);
groups.post(
  "/",
  authMiddleware,
  requireStudent,
  validate("json", CreateGroupSchema),
  groupController.createGroup,
);
groups.get("/:id", authMiddleware, groupController.getGroupById);
groups.patch(
  "/:id",
  authMiddleware,
  validate("json", UpdateGroupSchema),
  groupController.updateGroup,
);
groups.delete("/:id", authMiddleware, groupController.deleteGroup);
groups.post(
  "/:id/mentor",
  authMiddleware,
  requireTeacher,
  validate("json", JoinLeaveMentorSchema),
  groupController.joinLeaveMentor,
);
groups.post(
  "/:id/letters/generate",
  authMiddleware,
  requireTeacher,
  validate("json", GenerateLetterSchema),
  groupController.generateLetter,
);
groups.post(
  "/:id/documents/acceptance",
  authMiddleware,
  requireStudent,
  validate("json", UploadAcceptanceProofSchema),
  groupController.uploadAcceptanceProof,
);
groups.post(
  "/:id/report-non-acceptance",
  authMiddleware,
  requireStudent,
  validate("json", ReportNonAcceptanceSchema),
  groupController.reportNonAcceptance,
);
groups.post(
  "/:id/end",
  authMiddleware,
  requireTeacher,
  validate("json", EndPklSchema),
  groupController.endPkl,
);

app.route("/groups", groups);

// -------------------------------------------------------------
// 5. Attendances Routes (/api/attendances)
// -------------------------------------------------------------
const attendances = new Hono();
attendances.get(
  "/today",
  authMiddleware,
  attendanceController.getTodayAttendance,
);
attendances.get(
  "/",
  authMiddleware,
  validate("query", PaginationQuerySchema),
  attendanceController.listAttendances,
);
attendances.post(
  "/",
  authMiddleware,
  requireStudent,
  validate("json", SubmitAttendanceSchema),
  attendanceController.submitAttendance,
);
attendances.post(
  "/absence",
  authMiddleware,
  requireStudent,
  validate("json", SubmitAbsenceSchema),
  attendanceController.submitAbsence,
);
attendances.patch(
  "/:id",
  authMiddleware,
  validate("json", UpdateAbsenceSchema),
  attendanceController.updateAbsence,
);
attendances.delete("/:id", authMiddleware, attendanceController.deleteAbsence);

app.route("/attendances", attendances);

// -------------------------------------------------------------
// 6. Settings Routes (/api/settings)
// -------------------------------------------------------------
const settings = new Hono();
settings.get("/", authMiddleware, settingsController.getSettings);
settings.put(
  "/:type",
  authMiddleware,
  requireTeacher,
  validate("json", UpdateSettingsSchema),
  settingsController.updateSettings,
);

app.route("/settings", settings);

// -------------------------------------------------------------
// 7. Notifications Routes (/api/notifications)
// -------------------------------------------------------------
const notifications = new Hono();
notifications.get(
  "/capability",
  authMiddleware,
  notificationController.getNotificationCapability,
);
notifications.post(
  "/subscribe",
  authMiddleware,
  validate("json", SubscribePushSchema),
  notificationController.subscribePush,
);

app.route("/notifications", notifications);

// -------------------------------------------------------------
// 8. Storage / Files Routes (/api/storage)
// -------------------------------------------------------------
const storage = new Hono();
storage.get("/", authMiddleware, storageController.listStorageFiles);
storage.post("/upload", authMiddleware, storageController.uploadStorageFile);
storage.get("/:key{.+}", authMiddleware, storageController.getStorageFile);
storage.delete(
  "/:key{.+}",
  authMiddleware,
  storageController.deleteStorageFile,
);

app.route("/storage", storage);

// -------------------------------------------------------------
// 9. Dashboard Routes (/api/dashboard)
// -------------------------------------------------------------
const dashboard = new Hono();
dashboard.get(
  "/stats",
  authMiddleware,
  requireTeacher,
  dashboardController.getDashboardStats,
);

app.route("/dashboard", dashboard);

const activeApp = isDemoMode() ? createDemoApp() : app;

export { activeApp as app };
export const GET = handle(activeApp);
export const POST = handle(activeApp);
export const PUT = handle(activeApp);
export const PATCH = handle(activeApp);
export const DELETE = handle(activeApp);
