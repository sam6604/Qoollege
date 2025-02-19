// "use client"

// import React from "react"
// import { Radio, RadioGroup } from "@headlessui/react"
// import { Check } from "lucide-react"
// import Image from "next/image"
// import toast from "react-hot-toast"
// import OnboardingCard from "@/components/onboarding/card"
// import { ROLES } from "@/constants/onboarding-constants"
// import { SelectRoleData, selectRoleSchema } from "@/types/onboarding"

// interface SelectRoleProps {
//   onComplete: (data: SelectRoleData) => void
//   onBack: () => void
//   data?: SelectRoleData
//   isLoading: boolean
// }

// export default function SelectRole({ onComplete, onBack, data, isLoading }: SelectRoleProps) {
//   const [selectedRole, setSelectedRole] = React.useState(data?.role || ROLES[0])

//   const handleNext = () => {
//     try {
//       const validatedData = selectRoleSchema.parse({ role: selectedRole })
//       onComplete(validatedData)
//     } catch (error) {
//       toast.error("Please select a valid role")
//     }
//   }

//   return (
//     <OnboardingCard
//       heading="Select Role"
//       subHeading="Choose a role that best describes you."
//       firstStep
//       onNext={handleNext}
//       isLoading={isLoading}
//     >
//       <RadioGroup
//         value={selectedRole}
//         onChange={setSelectedRole}
//         className="my-8 flex items-center justify-center flex-wrap gap-8"
//       >
//         {ROLES.map((role) => (
//           <Radio
//             key={role.id}
//             value={role}
//             aria-label={role.name}
//             className="group relative w-[200px] flex flex-col items-center cursor-pointer rounded-lg border bg-white p-4 shadow-sm focus:outline-none data-[focus]:border-primary data-[focus]:ring-2 data-[focus]:ring-primary"
//           >
//             <Image
//               src={role.image || "/placeholder.svg"}
//               alt={`${role.name} image`}
//               width={100}
//               height={110}
//               className="py-2"
//             />
//             <p className="my-2 text-xl font-bold text-[#111]">{role.name}</p>
//             <Check
//               aria-hidden="true"
//               className="h-5 w-5 bg-white text-primary rounded-full [.group:not([data-checked])_&]:invisible absolute top-4 right-4"
//             />
//             <span
//               aria-hidden="true"
//               className="pointer-events-none absolute -inset-px rounded-lg border-2 border-transparent group-data-[focus]:border group-data-[checked]:border-primary"
//             />
//           </Radio>
//         ))}
//       </RadioGroup>
//     </OnboardingCard>
//   )
// }

