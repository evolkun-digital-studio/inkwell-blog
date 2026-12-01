export type StaffRole = "admin" | "subadmin";

export const isStaffRole = (user?: { role?: string | null } | null) => user?.role === "admin" || user?.role === "subadmin";
export const isAdministratorRole = (user?: { role?: string | null } | null) => user?.role === "admin";
