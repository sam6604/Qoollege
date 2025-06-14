// export const selectRole = "select-role"
export const basicInfo = "basic-info";
export const resume = "resume";
export const education = "education";
export const work = "work";
export const interests = "interests";
export const extraActivities = "extra-activities";
export const major = "major";
export const finalize = "finalize";

// export const ROLES = [
//   {
//     id: "PARENT",
//     image: "/onboarding/parent.png",
//     name: "Parent",
//   },
//   {
//     id: "STUDENT",
//     image: "/onboarding/student.png",
//     name: "Student",
//   },
// ]

export interface IOnboardingStep {
  value: string;
  sidebarName: string;
  tabName: string;
}

const ONBOARDING_STEPS: IOnboardingStep[] = [
  // {
  //   value: selectRole,
  //   sidebarName: "Select Role",
  //   tabName: "Select Role",
  // },
  {
    value: basicInfo,
    sidebarName: "Basic Information",
    tabName: "Basic Info",
  },
  // {
  //   value: resume,
  //   sidebarName: "Resume",
  //   tabName: "Resume",
  // },
  {
    value: interests,
    sidebarName: "Interests",
    tabName: "Interests",
  },
  {
    value: education,
    sidebarName: "Education",
    tabName: "Education",
  },
  {
    value: work,
    sidebarName: "Work",
    tabName: "Work",
  },

  {
    value: major,
    sidebarName: "Academic Interests",
    tabName: "Preferred Majors",
  },
  {
    value: finalize,
    sidebarName: "Finalize",
    tabName: "Finalize",
  },
];

export default ONBOARDING_STEPS;
