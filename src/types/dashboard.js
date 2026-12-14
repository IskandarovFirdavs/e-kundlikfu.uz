// Types of GET /practice/dashboard/ (JSDoc: this project is plain JavaScript, not TypeScript).
// Import nothing from here at run time; the file only documents the response shape.

/** @typedef {"university"|"faculty"|"department"|"teacher"} DashboardLevel */
/** @typedef {"faculty"|"department"|"group"} BreakdownBy */

/**
 * @typedef {Object} DashboardScope
 * @property {string} role               real role of the user
 * @property {boolean} is_superuser
 * @property {DashboardLevel} level
 * @property {string} today              "YYYY-MM-DD", Tashkent time
 * @property {string|null} date_from
 * @property {string|null} date_to
 */

/**
 * @typedef {Object} DashboardStudents
 * @property {number} total
 * @property {number} with_practice_days
 * @property {number} without_practice_days
 * @property {number} without_teacher
 * @property {number} teachers
 */

/**
 * no_permission = upcoming, pending = in progress, success = report sent, rejected = missed
 * @typedef {Object} DashboardPracticeDays
 * @property {number} total
 * @property {{pending:number, success:number, no_permission:number, rejected:number}} by_status
 * @property {number|null} report_rate   percent, null when no day is finished yet
 */

/**
 * @typedef {Object} DashboardFinalReports
 * @property {number} total
 * @property {{pending:number, signed:number, approved:number, rejected:number}} by_status
 * @property {number} pdf_failed
 * @property {number} pdf_generating
 * @property {number|null} waiting_for_me   null for roles other than teacher and head_of_department
 */

/**
 * @typedef {Object} DashboardBreakdownItem
 * @property {number} id
 * @property {string} name
 * @property {number} students
 * @property {number} practice_days
 * @property {number} done
 * @property {number} missed
 * @property {number|null} report_rate
 * @property {number} final_reports_approved
 */

/**
 * @typedef {Object} DashboardResponse
 * @property {DashboardScope} scope
 * @property {DashboardStudents} students
 * @property {DashboardPracticeDays} practice_days
 * @property {{practice_days:number, in_progress:number, with_report:number}} today
 * @property {{total:number, last_7_days:number}} reports
 * @property {DashboardFinalReports} final_reports
 * @property {{date:string, count:number}[]} reports_per_day   always 14 items, oldest first
 * @property {{by: BreakdownBy, items: DashboardBreakdownItem[]}} breakdown
 * @property {{student_id:number, full_name:string, group:string, missed_days:number}[]} attention
 */

export {};
