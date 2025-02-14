export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface SettingsTab {
  title: string;
  value: string;
}

export interface PersonalInfo {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  dateOfBirth: string;
  gender: string;
  about: string;
  profilePicture?: string;
}
