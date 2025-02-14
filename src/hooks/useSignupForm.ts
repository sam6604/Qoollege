// import { useState } from 'react';
// import { useForm } from 'react-hook-form';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { useMutation } from '@tanstack/react-query';
// import { signUpSchema, SignUpFormData } from '@/types/auth';
// import { useToast } from '@/hooks/use-toast';

// const simulateApiCall = async (data: SignUpFormData): Promise<void> => {
//   await new Promise((resolve) => setTimeout(resolve, 2000));
//   if (Math.random() < 0.8) {
//     return Promise.resolve();
//   }
//   return Promise.reject(new Error("Random API error"));
// };

// export const useSignUpForm = () => {
//   const [showParentEmailModal, setShowParentEmailModal] = useState(false);
//   const { toast } = useToast();

//   const form = useForm<SignUpFormData>({
//     resolver: zodResolver(signUpSchema),
//     defaultValues: {
//       email: '',
//       fullName: '',
//       dateOfBirth: undefined,
//       password: '',
//       confirmPassword: '',
//       acceptTerms: false,
//       parentEmail: '',
//     },
//   });

//   const mutation = useMutation({
//     mutationFn: (data: SignUpFormData) => {
//       console.log("Simulating API call with data:", data);
//       return simulateApiCall(data);
//     },
//     onSuccess: () => {
//       console.log("Form submission successful");
//       toast({ title: "Success", description: "Form submitted successfully" });
//     },
//     onError: (error) => {
//       console.error("Form submission failed:", error);
//       toast({ title: "Error", description: error.message, variant: "destructive" });
//     },
//   });

//   const isUserUnder16 = (dateOfBirth: Date): boolean => {
//     const today = new Date();
//     const birthDate = new Date(dateOfBirth);
//     let age = today.getFullYear() - birthDate.getFullYear();
//     const m = today.getMonth() - birthDate.getMonth();
//     if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
//       age--;
//     }
//     console.log("Calculated age:", age);
//     return age < 16;
//   };

//   const onSubmit = (data: SignUpFormData) => {
//     console.log("Form submitted with data:", data);
//     if (data.dateOfBirth && isUserUnder16(data.dateOfBirth)) {
//       console.log("User is under 16, showing parent email modal");
//       setShowParentEmailModal(true);
//     } else {
//       console.log("User is 16 or older, submitting form");
//       mutation.mutate(data);
//     }
//   };

//   const handleParentEmailSubmit = (parentEmail: string) => {
//     console.log("Parent email submitted:", parentEmail);
//     if (parentEmail === form.getValues('email')) {
//       console.log("Parent email matches user email, showing error toast");
//       toast({ 
//         title: "Nice try!", 
//         description: "Your parent's email can't be the same as yours. Unless you're your own parent, which would be pretty cool, but also impossible. 😉", 
//       });
//     } else {
//       console.log("Parent email accepted, submitting form");
//       setShowParentEmailModal(false);
//       mutation.mutate({ ...form.getValues(), parentEmail });
//     }
//   };

//   return {
//     form,
//     showParentEmailModal,
//     setShowParentEmailModal,
//     onSubmit,
//     handleParentEmailSubmit,
//     isSubmitting: mutation.isPending,
//   };
// };

