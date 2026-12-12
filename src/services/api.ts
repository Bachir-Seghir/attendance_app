
import i18n from "../i18n";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000/api";

const TOKEN_KEY = "attendance_token";

const apiErrorKeys: Record<string, string> = {
  "Email and password are required.": "emailPasswordRequired",
  "Invalid email or password.": "invalidCredentials",
  "Login failed.": "loginFailed",
  "User not found.": "userNotFound",
  "Unable to retrieve user.": "retrieveUserFailed",
  "Failed to retrieve users.": "retrieveUsersFailed",
  "Name, valid email, and password (at least 8 characters) are required.": "createUserInvalid",
  "Invalid user role.": "invalidRole",
  "An attendance officer must be assigned to a department.": "officerDepartmentRequired",
  "Selected department does not exist.": "departmentMissing",
  "An account with this email already exists.": "emailExists",
  "Failed to create user.": "createUserFailed",
  "Invalid user ID.": "invalidUserId",
  "Name must contain between 1 and 100 characters.": "userNameLength",
  "A valid email is required.": "validEmailRequired",
  "This email is already used by another account.": "emailAlreadyUsed",
  "The Super Admin role cannot be removed from this account.": "cannotRemoveSuperAdmin",
  "Failed to update user.": "updateUserFailed",
  "Valid user ID and isActive status are required.": "invalidUserStatus",
  "You cannot deactivate your own account.": "cannotDeactivateSelf",
  "Failed to change user status.": "changeUserStatusFailed",
  "Valid user ID and password (at least 8 characters) are required.": "invalidPasswordReset",
  "Failed to reset user password.": "resetPasswordFailed",
  "Department name is required": "departmentNameRequired",
  "Department name is required.": "departmentNameRequired",
  "Failed to retrieve departments": "retrieveDepartmentsFailed",
  "Failed to create department": "createDepartmentFailed",
  "Invalid department ID.": "invalidDepartmentId",
  "Department name must contain between 1 and 100 characters.": "departmentNameLength",
  "Department not found.": "departmentNotFound",
  "Department not found": "departmentNotFound",
  "A department with this name already exists.": "duplicateDepartment",
  "Failed to update department.": "updateDepartmentFailed",
  "This department cannot be deleted because employees or users are assigned to it.": "departmentInUse",
  "Failed to delete department.": "deleteDepartmentFailed",
  "Employee name is required": "employeeNameRequired",
  "A valid department ID is required": "validDepartmentRequired",
  "A valid department ID is required.": "validDepartmentRequired",
  "Failed to create employee": "createEmployeeFailed",
  "Your account has no assigned department.": "noAssignedDepartment",
  "You cannot modify attendance.": "attendancePermission",
  "Cannot modify attendance for an inactive employee.": "inactiveEmployeeAttendance",
  "Invalid attendance interval.": "invalidAttendance",
  "Attendance intervals cannot overlap": "overlapExisting",
  "Failed to retrieve employees": "retrieveEmployeesFailed",
  "Invalid employee ID": "invalidEmployeeId",
  "Invalid employee ID.": "invalidEmployeeId",
  "Employee not found": "employeeNotFound",
  "Employee name must be between 1 and 100 characters": "employeeNameLength",
  "Employee post must not exceed 100 characters": "employeePostLength",
  "Insufficient CR balance.": "insufficientCRBalance",
  "CR leave cannot contain work intervals.": "crLeaveHasIntervals",
  "No changes provided": "noChanges",
  "Failed to update employee": "updateEmployeeFailed",
  "Employee is already inactive": "employeeInactive",
  "Failed to deactivate employee": "deactivateEmployeeFailed",
  "Employee is already active": "employeeActive",
  "Failed to reactivate employee": "reactivateEmployeeFailed",
  "A valid employee ID is required": "validEmployeeRequired",
  "A valid date is required (YYYY-MM-DD)": "validDateRequired",
  "A valid date is required (YYYY-MM-DD).": "validDateRequired",
  "Invalid attendance value.": "invalidAttendance",
  "Attendance value is required": "attendanceValueRequired",
  "Failed to save attendance": "saveAttendanceFailed",
  "Failed to retrieve attendance": "retrieveAttendanceFailed",
  "Valid employee ID and date are required": "validEmployeeDateRequired",
  "Invalid attendance date.": "invalidAttendanceDate",
  "Failed to delete attendance": "deleteAttendanceFailed",
  "Changes must be an array": "changesArrayRequired",
  "A non-empty changes array is required.": "nonEmptyChanges",
  "Invalid attendance data.": "invalidAttendance",
  "Invalid employee, date, or intervals.": "invalidEmployeeDateIntervals",
  "Invalid interval. Times must be between 00:00 and 24:00.": "invalidIntervalTime",
  "This interval overlaps with existing attendance.": "overlapExisting",
  "Failed to save attendance intervals.": "saveIntervalsFailed",
  "Invalid interval group ID.": "invalidIntervalGroupId",
  "Invalid attendance interval group.": "invalidIntervalGroup",
  "Attendance interval not found.": "intervalNotFound",
  "Failed to save attendance interval.": "saveIntervalFailed",
  "Failed to update attendance interval.": "updateIntervalFailed",
  "A concurrent attendance update occurred. Please retry.": "concurrentAttendance",
  "Failed to delete attendance interval.": "deleteIntervalFailed",
  "Valid startDate and endDate are required (YYYY-MM-DD).": "invalidDateRange",
  "startDate must be before or equal to endDate.": "startAfterEnd",
  "Failed to fetch attendance period.": "periodNotFound",
  "The unlocked field must be a boolean.": "invalidUnlocked",
  "Failed to update attendance period.": "updatePeriodFailed",
  "The attendance period range cannot exceed 63 days.": "rangeTooLong",
  "Failed to fetch attendance period locks.": "retrieveLocksFailed",
  "A valid company-period startDate (the 21st) is required.": "invalidCompanyPeriodStart",
  "periodStartLock must be AUTO, LOCKED, or UNLOCKED.": "invalidPeriodLockMode",
  "Failed to update partial attendance period lock.": "updatePartialLockFailed",
  "Authentication required.": "authenticationRequired",
  "Authentication configuration error.": "authConfiguration",
  "Invalid authentication token.": "invalidToken",
  "Invalid or expired authentication token.": "expiredToken",
  "Authentication failed.": "authFailed",
  "You don't have permission to perform this action.": "permissionDenied",
  "This part of the attendance period is locked. Contact your manager if it needs to be reopened.": "lockedPartial",
  "This attendance period is locked. Contact your manager if it needs to be reopened.": "lockedWhole",
  "Future attendance cannot be saved. You can only save attendance for today or past dates.": "futureAttendance",
  "No attendance changes provided": "noAttendanceChanges",
  "Failed to retrieve public holidays.": "retrievePublicHolidaysFailed",
  "Failed to save public holidays.": "savePublicHolidaysFailed",
  "A valid year between 1900 and 2200 is required.": "invalidHolidayYear",
  "A valid year and holiday list are required.": "publicHolidayYearRequired",
  "The public holiday range cannot exceed 63 days.": "publicHolidayRangeTooLong",
  "Invalid public holiday attendance range.": "invalidHolidayAttendanceRange",
  "Invalid public holiday data.": "invalidPublicHoliday",
  "Public holiday dates must be unique.": "duplicatePublicHolidayDate",
};

function translateApiError(message: string): string {
  if (message.startsWith("Duplicate attendance day:")) {
    return i18n.t("apiErrors.duplicateAttendanceDay", {
      date: message.split(":").slice(1).join(":").trim(),
    });
  }

  const overlap = /^Overlapping intervals for employee (.+) on (.+)\.$/.exec(message);
  if (overlap) {
    return i18n.t("apiErrors.overlappingIntervals", {
      employeeId: overlap[1],
      date: overlap[2],
    });
  }

  if (message.startsWith("Invalid attendance value:")) {
    return i18n.t("apiErrors.invalidAttendance");
  }

  const key = apiErrorKeys[message];
  return key ? i18n.t(`apiErrors.${key}`) : i18n.t("apiErrors.requestFailed");
}

// ============================================================
// AUTH TOKEN
// ============================================================

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

// ============================================================
// API REQUEST
// ============================================================

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  try {
    const headers = new Headers(options.headers);
    const token = getAuthToken();

    headers.set("Content-Type", "application/json");

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);

      if (response.status === 401) {
        clearAuthToken();
        window.dispatchEvent(new Event("auth:unauthorized"));
      }

      const message =
        typeof errorData?.message === "string"
          ? errorData.message
          : `API Error: ${response.status}`;
      throw new Error(translateApiError(message));
    }

    return response.json() as Promise<T>;
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        i18n.t("apiErrors.network"),
        { cause: error }
      );
    }

    throw error;
  }
}


//* ============================================================*
//* ATTENDANCE PERIOD LOCK
//* ============================================================*

export interface AttendancePeriodLock {
  startDate: string;
  endDate: string;
  previousPeriodUnlocked: boolean;
}

export type PeriodStartLockMode = "AUTO" | "LOCKED" | "UNLOCKED";

export interface AttendancePeriodLockStatus {
  startDate: string;
  endDate: string;
  previousPeriodUnlocked: boolean;
  periodStartLock: PeriodStartLockMode;
  partialStartDate: string;
  partialEndDate: string;
  partialLockActive: boolean;
  wholePeriodLocked: boolean;
}

interface AttendancePeriodLockResponse {
  status: string;
  message?: string;
  period: AttendancePeriodLock;
}

interface AttendancePeriodLocksResponse {
  status: string;
  periods: AttendancePeriodLockStatus[];
}

export async function getPreviousAttendancePeriod(): Promise<AttendancePeriodLock> {
  const response = await apiRequest<AttendancePeriodLockResponse>(
    "/attendance-period/previous"
  );

  return response.period;
}

export async function setPreviousAttendancePeriodLock(
  unlocked: boolean
): Promise<AttendancePeriodLock> {
  const response = await apiRequest<AttendancePeriodLockResponse>(
    "/attendance-period/previous",
    {
      method: "PATCH",
      body: JSON.stringify({ unlocked }),
    }
  );

  return response.period;
}

export async function getAttendancePeriodLocks(
  startDate: string,
  endDate: string
): Promise<AttendancePeriodLockStatus[]> {
  const query = new URLSearchParams({ startDate, endDate });
  const response = await apiRequest<AttendancePeriodLocksResponse>(
    `/attendance-period/locks?${query}`
  );

  return response.periods;
}

export async function setAttendancePeriodStartLock(
  startDate: string,
  periodStartLock: PeriodStartLockMode
): Promise<AttendancePeriodLockStatus> {
  const response = await apiRequest<{
    status: string;
    period: AttendancePeriodLockStatus;
  }>("/attendance-period/partial-lock", {
    method: "PATCH",
    body: JSON.stringify({ startDate, periodStartLock }),
  });

  return response.period;
}


// ============================================================
// AUTHENTICATION
// ============================================================

export interface Department {
  id: number;
  name: string;
}

export async function getDepartments(): Promise<Department[]> {
  const response = await apiRequest<{
    status: string;
    data: Department[];
  }>("/departments");

  return response.data;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role:
    | "SUPER_ADMIN"
    | "MANAGER"
    | "ATTENDANCE_OFFICER"
    | "VISITOR";
  departmentId: number | null;
}

export type UserRole =
  | "SUPER_ADMIN"
  | "MANAGER"
  | "ATTENDANCE_OFFICER"
  | "VISITOR";

export interface ManagedUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  departmentId: number | null;
  isActive: boolean;
  createdAt: string;
  department?: Department | null;
}

interface LoginResponse {
  status: string;
  token: string;
  user: AuthUser;
}

export async function login(
  email: string,
  password: string
): Promise<AuthUser> {
  const response = await apiRequest<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  setAuthToken(response.token);

  return response.user;
}

export function logout(): void {
  clearAuthToken();
}

// ============================================================
// EMPLOYEES
// ============================================================

export interface Employee {
  id: number;
  name: string;
  departmentId: number;
  post: string;
  crBalance: number;
  isActive: boolean;
  department: Department;
}

export async function getEmployees(
  includeInactive = false,
  startDate?: string,
  endDate?: string
): Promise<Employee[]> {
  const params = new URLSearchParams();

  params.set("includeInactive", String(includeInactive));

  if (startDate && endDate) {
    params.set("startDate", startDate);
    params.set("endDate", endDate);
  }

  const query = params.toString();

  const response = await apiRequest<{
    status: string;
    data: Employee[];
  }>(`/employees${query ? `?${query}` : ""}`);

  return response.data;
}

// ============================================================
// ATTENDANCE INTERVALS
// ============================================================

export interface AttendanceInterval {
  id: number;
  attendanceId: number;
  groupId: string;
  startMinute: number;
  endMinute: number;
}

export interface AttendanceRecord {
  id: number;
  employeeId: number;
  date: string;
  value: string;
  intervals: AttendanceInterval[];
  crTransactions?: { amount: number; reason: string }[];
  employee?: Employee;
}

interface AttendanceResponse {
  status: string;
  data: AttendanceRecord[];
}

interface AttendanceIntervalResponse {
  status: string;
  data: AttendanceInterval[];
}

// GET ATTENDANCE

export async function getAttendance(
  startDate: string,
  endDate: string
): Promise<AttendanceRecord[]> {
  const params = new URLSearchParams({
    startDate,
    endDate,
  });

  const response = await apiRequest<AttendanceResponse>(
    `/attendance?${params.toString()}`
  );

  return response.data;
}

// CREATE INTERVAL

export async function createAttendanceInterval(data: {
  employeeId: number;
  date: string;
  startMinute: number;
  endMinute: number;
}): Promise<AttendanceInterval[]> {
  const response = await apiRequest<AttendanceIntervalResponse>(
    "/attendance/intervals",
    {
      method: "POST",
      body: JSON.stringify(data),
    }
  );

  return response.data;
}

// UPDATE INTERVAL

export async function updateAttendanceInterval(
  groupId: string,
  data: {
    employeeId: number;
    date: string;
    startMinute: number;
    endMinute: number;
  }
): Promise<AttendanceInterval[]> {
  const response = await apiRequest<AttendanceIntervalResponse>(
    `/attendance/intervals/${groupId}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    }
  );

  return response.data;
}

// DELETE INTERVAL

export async function deleteAttendanceInterval(
  groupId: string
): Promise<void> {
  await apiRequest(`/attendance/intervals/${groupId}`, {
    method: "DELETE",
  });
}

// ============================================================
// LEGACY ATTENDANCE FUNCTIONS
// Keep temporarily for components still using the old model.
// ============================================================

export async function saveAttendance(
  employeeId: number,
  date: string,
  value: string
): Promise<void> {
  await apiRequest("/attendance", {
    method: "POST",
    body: JSON.stringify({
      employeeId,
      date,
      value,
    }),
  });
}

export async function deleteAttendance(
  employeeId: number,
  date: string
): Promise<void> {
  await apiRequest(
    `/attendance?employeeId=${employeeId}&date=${date}`,
    {
      method: "DELETE",
    }
  );
}

export interface AttendanceChange {
  employeeId: number;
  date: string;
  value: string;
}

export type PublicHolidayType = "NATIONAL" | "RELIGIOUS";

export interface PublicHoliday {
  id: number;
  date: string;
  name: string;
  type: PublicHolidayType;
  source: string | null;
  isConfirmed: boolean;
}

interface PublicHolidayResponse {
  status: string;
  data: PublicHoliday[];
}

export async function getPublicHolidaysForYear(
  year: number
): Promise<PublicHoliday[]> {
  const response = await apiRequest<PublicHolidayResponse>(
    `/public-holidays?${new URLSearchParams({ year: String(year) })}`
  );
  return response.data;
}

export async function getPublicHolidaysForRange(
  startDate: string,
  endDate: string
): Promise<PublicHoliday[]> {
  const query = new URLSearchParams({ startDate, endDate });
  const response = await apiRequest<PublicHolidayResponse>(
    `/public-holidays?${query}`
  );
  return response.data;
}

export async function savePublicHolidays(
  year: number,
  holidays: Pick<PublicHoliday, "date" | "name" | "type">[]
): Promise<PublicHoliday[]> {
  const response = await apiRequest<PublicHolidayResponse>(
    `/public-holidays/${year}`,
    {
      method: "PUT",
      body: JSON.stringify({ holidays }),
    }
  );
  return response.data;
}

export interface AttendanceSaveResult {
  savedCount: number;
  publicHolidaysCreatedCount: number;
  publicHolidaysSkippedLockedCount: number;
}

export interface PublicHolidayFill {
  startDate: string;
  endDate: string;
  departmentId: number | null;
}

export async function saveAttendanceBatch(
  changes: AttendanceChange[],
  publicHolidayFill?: PublicHolidayFill
): Promise<AttendanceSaveResult> {
  return apiRequest<AttendanceSaveResult>("/attendance/batch", {
    method: "POST",
    body: JSON.stringify({ changes, publicHolidayFill }),
  });
}

// ============================================================
// USER MANAGEMENT
// ============================================================

export async function getUsers(): Promise<ManagedUser[]> {
  const response = await apiRequest<{
    status: string;
    data: ManagedUser[];
  }>("/users");

  return response.data;
}

export async function createUser(data: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  departmentId: number | null;
}): Promise<void> {
  await apiRequest("/users", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateUser(
  id: number,
  data: {
    name: string;
    email: string;
    role: UserRole;
    departmentId: number | null;
  }
): Promise<void> {
  await apiRequest(`/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function changeUserStatus(
  id: number,
  isActive: boolean
): Promise<void> {
  await apiRequest(`/users/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
}

export async function resetUserPassword(
  id: number,
  password: string
): Promise<void> {
  await apiRequest(`/users/${id}/password`, {
    method: "PATCH",
    body: JSON.stringify({ password }),
  });
}
