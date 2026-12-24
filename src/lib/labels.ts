import type { JobContactRelationshipType, RoleType } from "@/lib/schemas";

export const roleTypeLabels: Record<RoleType, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  in_person: "In-person",
};

export const relationshipLabels: Record<JobContactRelationshipType, string> = {
  referral: "Referral",
  recruiter: "Recruiter",
  hiring_manager: "Hiring manager",
  employee: "Employee",
  other: "Other",
};
