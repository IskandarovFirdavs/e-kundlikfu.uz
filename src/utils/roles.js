import { ROLES } from "../constants/roles.js";

export const STAFF_ROLES = [
  ROLES.ADMIN,
  ROLES.SUPER_USER,
  ROLES.RECTOR,
  ROLES.VICE_RECTOR,
  ROLES.DEAN,
  ROLES.DEPUTY_DEAN,
  ROLES.HEAD_OF_DEPARTMENT,
  ROLES.TEACHER,
];

export const isAdminRole = (role) => role === ROLES.ADMIN || role === ROLES.SUPER_USER;
export const isRectorRole = (role) => role === ROLES.RECTOR || role === ROLES.VICE_RECTOR;
export const isDeanRole = (role) => role === ROLES.DEAN || role === ROLES.DEPUTY_DEAN;

// The first page of each role after login.
export function getHomePath(role) {
  switch (role) {
    case ROLES.STUDENT:
      return "/student/dashboard";
    case ROLES.TEACHER:
      return "/students";
    case ROLES.HEAD_OF_DEPARTMENT:
      return "/directions";
    case ROLES.DEAN:
    case ROLES.DEPUTY_DEAN:
      return "/departments";
    case ROLES.RECTOR:
    case ROLES.VICE_RECTOR:
      return "/faculties";
    case ROLES.ADMIN:
    case ROLES.SUPER_USER:
      return "/admin/dashboard";
    default:
      return "/404";
  }
}
