// "use client";

// import type React from "react";
// import { useState, useEffect } from "react";
// import { Plus, GraduationCap, X, Edit } from "lucide-react";
// import { format } from "date-fns";
// import toast from "react-hot-toast";
// import CreatableSelect from "react-select/creatable";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { Label } from "@/components/ui/label";
// import { DatePicker } from "@/components/ui/date-picker";
// import OnboardingCard from "@/components/onboarding/card";
// import { type EducationData, educationSchema } from "@/types/onboarding";
// import { fetchWithAuth } from "@/lib/api";
// import { cn } from "@/lib/utils";
// import { Switch } from "@/components/ui/switch";

// export interface School {
//   id: string;
//   name: string;
//   city?: string | null;
//   state?: string | null;
//   website?: string | null;
//   type?: string | null;
// }

// interface EducationProps {
//   onComplete: (data: EducationData) => void;
//   onBack: () => void;
//   data: EducationData;
//   isLoading: boolean;
// }

// export default function Education({
//   onComplete,
//   onBack,
//   data,
//   isLoading,
// }: EducationProps) {
//   const [educations, setEducations] = useState<EducationData["educations"]>(
//     data?.educations || []
//   );
//   const [isAdding, setIsAdding] = useState(false);
//   const [editingId, setEditingId] = useState<string | null>(null);
//   const [schools, setSchools] = useState<School[]>([]);
//   const [formData, setFormData] = useState({
//     school: null as School | null,
//     startDate: "",
//     graduationYear: "" as string | number,
//     gpa: "",
//     currentlyStudying: false,
//   });
//   const [errors, setErrors] = useState<Record<string, string>>({});
//   const [loading, setLoading] = useState(false);
//   const [isCreatingSchool, setIsCreatingSchool] = useState(false);

//   useEffect(() => {
//     const fetchEducations = async () => {
//       try {
//         const response = await fetchWithAuth(
//           `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/educations/?skip=0&limit=100`,
//           {
//             method: "GET",
//           }
//         );

//         if (!response.ok) {
//           throw new Error("Failed to fetch education details");
//         }

//         const result = await response.json();
//         setEducations(
//           result.data.map((education: any) => ({
//             id: education.id,
//             school: {
//               id: education.highschool_id,
//             },
//             startDate: education.start_date,
//             graduationYear: education.graduation_year,
//             gpa: education.gpa,
//             currentlyStudying: education.currently_studying,
//           }))
//         );

//         // If no educations, open the form directly
//         if (result.data.length === 0) {
//           setIsAdding(true);
//         }
//       } catch (error: any) {
//         console.error("Error fetching education details:", error);
//         toast.error(
//           error.message ||
//             "Something went wrong while fetching education details"
//         );
//       }
//     };

//     const fetchHighschools = async () => {
//       try {
//         const response = await fetchWithAuth(
//           `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/high-schools/`,
//           {
//             method: "GET",
//           }
//         );

//         if (!response.ok) {
//           throw new Error("Failed to fetch highschools");
//         }

//         const result = await response.json();
//         setSchools(Array.isArray(result) ? result : []);
//       } catch (error: any) {
//         console.error("Error fetching highschools:", error);
//         toast.error(
//           error.message || "Something went wrong while fetching highschools"
//         );
//         setSchools([]); // Set to empty array if there's an error
//       }
//     };

//     fetchEducations();
//     fetchHighschools();
//   }, []);

//   const validateForm = () => {
//     try {
//       const singleEducation = educationSchema.shape.educations.element.parse({
//         id: editingId || crypto.randomUUID(),
//         ...formData,
//         school: formData.school || {
//           id: "",
//           name: "",
//           city: "",
//           state: "",
//           website: "",
//         },
//       });
//       setErrors({});
//       return singleEducation;
//     } catch (error: any) {
//       const newErrors: Record<string, string> = {};
//       if (error.errors) {
//         error.errors.forEach((err: any) => {
//           const field = err.path[err.path.length - 1];
//           newErrors[field] = err.message;
//         });
//       }
//       setErrors(newErrors);
//       return null;
//     }
//   };

//   const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     const { name, value } = e.target;
//     setFormData((prev) => ({
//       ...prev,
//       [name]: value,
//     }));

//     if (errors[name]) {
//       setErrors((prev) => ({ ...prev, [name]: "" }));
//     }
//   };

//   const handleDateChange = (date: Date | undefined) => {
//     setFormData((prev) => ({
//       ...prev,
//       startDate: date ? date.toISOString().split("T")[0] : "",
//     }));
//     if (errors.startDate) {
//       setErrors((prev) => ({ ...prev, startDate: "" }));
//     }
//   };

//   const handleCreateSchool = async (schoolName: string) => {
//     if (!schoolName) {
//       return;
//     }
//     setFormData((prev) => ({ ...prev, school: null }));
//     setIsCreatingSchool(true);
//     try {
//       const response = await fetchWithAuth(
//         `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/high-schools/?name=` +
//           schoolName,
//         {
//           method: "POST",
//         }
//       );

//       if (!response.ok) {
//         throw new Error(
//           "Something went wrong while adding a new school. Please try again later."
//         );
//       }

//       const newSchool: School = await response.json();
//       toast.success("New school added successfully");
//       setSchools((prevSchools) => [...prevSchools, newSchool]);
//       setFormData((prev) => ({ ...prev, school: newSchool }));
//     } catch (error: any) {
//       console.error("Error creating new school:", error);
//       toast.error(error.message || "Failed to create new school");
//       // Reset the school selection if there's an error
//       setFormData((prev) => ({ ...prev, school: null }));
//     } finally {
//       setIsCreatingSchool(false);
//     }
//   };

//   const handleSchoolChange = (selectedOption: School | null) => {
//     if (!isCreatingSchool) {
//       setFormData((prev) => ({ ...prev, school: selectedOption }));
//       if (errors.school) {
//         setErrors((prev) => ({ ...prev, school: "" }));
//       }
//     }
//   };

//   const handleDelete = async (id: string) => {
//     try {
//       const response = await fetchWithAuth(
//         `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/educations/${id}`,
//         {
//           method: "DELETE",
//         }
//       );

//       if (!response.ok) {
//         throw new Error("Failed to delete education");
//       }

//       setEducations((prev) => prev.filter((edu) => edu.id !== id));
//       toast.success("Education deleted successfully");
//     } catch (error: any) {
//       console.error("Error deleting education:", error);
//       toast.error(error.message || "Failed to delete education");
//     }
//   };

//   const handleEdit = (education: any) => {
//     // Find the school object from the schools array
//     const schoolObj = schools.find(
//       (school) => school.id === education.school.id
//     ) || {
//       id: education.school.id,
//       name: education.school.name,
//       city: education.school.city,
//       state: education.school.state,
//       website: education.school.website,
//     };

//     // Set form data with the education details
//     setFormData({
//       school: schoolObj,
//       startDate: education.startDate,
//       graduationYear: education.graduationYear,
//       gpa: education.gpa.toString(),
//       currentlyStudying: education.currentlyStudying || false,
//     });

//     // Set editing ID and show the form
//     setEditingId(education.id);
//     setIsAdding(true);
//     setErrors({});
//   };

//   const handleAdd = async () => {
//     console.log(formData);
//     const validatedEducation = validateForm();
//     if (!validatedEducation) {
//       toast.error("Please fill in all required fields correctly");
//       return;
//     }

//     setLoading(true);

//     try {
//       const graduationYear = formData.graduationYear
//         ? new Date(Number(formData.graduationYear), 0, 1)
//             .toISOString()
//             .split("T")[0]
//         : null;

//       const educationData = {
//         highschool_id: formData.school?.id,
//         start_date: formData.startDate,
//         graduation_year: graduationYear,
//         gpa: formData.gpa ? Number.parseFloat(formData.gpa) : null,
//         currently_studying: formData.currentlyStudying,
//       };

//       if (editingId) {
//         const response = await fetchWithAuth(
//           `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/educations/${editingId}`,
//           {
//             method: "PUT",
//             body: JSON.stringify(educationData),
//           }
//         );

//         const result = await response.json();

//         if (!response.ok) {
//           throw new Error(
//             result.message || "Failed to update education details"
//           );
//         }

//         toast.success("Education details updated successfully");

//         // Update the education in the list
//         setEducations((prev) =>
//           prev.map((edu) =>
//             edu.id === editingId
//               ? {
//                   ...validatedEducation,
//                   id: editingId,
//                 }
//               : edu
//           )
//         );
//       } else {
//         // Add new education
//         const response = await fetchWithAuth(
//           `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/educations/`,
//           {
//             method: "POST",
//             body: JSON.stringify(educationData),
//           }
//         );

//         const result = await response.json();

//         if (!response.ok) {
//           throw new Error(result.message || "Failed to save education details");
//         }

//         toast.success("Education details saved successfully");

//         setEducations((prev) => [
//           ...prev,
//           {
//             ...validatedEducation,
//             id: result.data.id,
//           },
//         ]);
//       }

//       // Reset form
//       setIsAdding(false);
//       setEditingId(null);
//       setFormData({
//         school: null,
//         startDate: "",
//         graduationYear: "" as string | number,
//         gpa: "",
//         currentlyStudying: false,
//       });
//     } catch (error: any) {
//       console.error("Error:", error);
//       toast.error(error.message || "Something went wrong");
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleNext = () => {
//     try {
//       const validatedData = educationSchema.parse({ educations });
//       onComplete(validatedData);
//     } catch (error) {
//       toast.error("Please add at least one education record");
//     }
//   };

//   return (
//     <OnboardingCard
//       heading="Education"
//       subHeading="Tell us about your high school education."
//       onNext={handleNext}
//       onBack={onBack}
//       isLoading={isLoading}
//     >
//       <div className="space-y-6 mt-8">
//         {educations.map((education) => (
//           <div
//             key={education.id}
//             className="flex items-start justify-between p-6 rounded-lg border bg-card text-card-foreground shadow-xs"
//           >
//             <div className="flex gap-4">
//               <div className="p-4 bg-main/10 rounded-lg flex items-center">
//                 <GraduationCap className="size-7 text-primary" />
//               </div>
//               <div className="space-y-1">
//                 <h3 className="font-semibold text-lg">
//                   {education.school.name}
//                 </h3>
//                 <div className="grid grid-cols-3 gap-x-12">
//                   <div>
//                     <p className="font-medium text-sm">Start Date</p>
//                     <p className="text-sm text-muted-foreground">
//                       {education.startDate
//                         ? format(new Date(education.startDate), "MMM yyyy")
//                         : "N/A"}
//                     </p>
//                   </div>
//                   <div>
//                     <p className="font-medium text-sm">Graduation Year</p>
//                     <p className="text-sm text-muted-foreground">
//                       {education.graduationYear}
//                     </p>
//                   </div>
//                   <div>
//                     <p className="font-medium text-sm">GPA</p>
//                     <p className="text-sm text-muted-foreground">
//                       {education.gpa}
//                     </p>
//                   </div>
//                 </div>
//                 {education.currentlyStudying && (
//                   <div className="col-span-3 mt-1">
//                     <span className="text-sm bg-primary/10 text-primary px-2 py-1 rounded-full">
//                       Currently Studying
//                     </span>
//                   </div>
//                 )}
//               </div>
//             </div>
//             <div className="flex gap-2">
//               <Button
//                 variant="ghost"
//                 size="icon"
//                 onClick={() => handleEdit(education)}
//               >
//                 <Edit className="h-4 w-4" />
//               </Button>
//               <Button
//                 variant="ghost"
//                 size="icon"
//                 onClick={() => handleDelete(education.id)}
//               >
//                 <X className="h-4 w-4" />
//               </Button>
//             </div>
//           </div>
//         ))}

//         {isAdding ? (
//           <div className="space-y-4 p-6 rounded-lg border">
//             <div>
//               <Label htmlFor="school">High School</Label>
//               <CreatableSelect
//                 id="school"
//                 isClearable
//                 isDisabled={isCreatingSchool}
//                 placeholder={
//                   isCreatingSchool
//                     ? "Creating new school..."
//                     : "Select or create a high school..."
//                 }
//                 options={schools.map((school) => ({
//                   value: school.id,
//                   label: school.name,
//                   ...school, // Pass the entire school object
//                 }))}
//                 onChange={(newValue: any) => {
//                   // Extract the full school object from the selected option
//                   const selectedSchool = newValue
//                     ? {
//                         id: newValue.value,
//                         name: newValue.label,
//                         city: newValue.city,
//                         state: newValue.state,
//                         website: newValue.website,
//                       }
//                     : null;
//                   handleSchoolChange(selectedSchool);
//                 }}
//                 onCreateOption={handleCreateSchool}
//                 value={
//                   formData.school
//                     ? {
//                         value: formData.school.id,
//                         label: formData.school.name,
//                       }
//                     : null
//                 }
//                 unstyled
//                 classNames={{
//                   control: ({ isFocused }) =>
//                     cn(
//                       "flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs transition-colors",
//                       "placeholder:text-muted-foreground focus-visible:outline-hidden",
//                       "disabled:cursor-not-allowed disabled:opacity-50",
//                       isFocused && "ring-1 ring-ring",
//                       errors.school && "border-destructive ring-destructive"
//                     ),
//                   placeholder: () => "text-muted-foreground",
//                   input: () => "text-sm",
//                   menu: () =>
//                     "mt-2 rounded-md border bg-popover text-popover-foreground shadow-md py-1",
//                   menuList: () => "text-sm",
//                   option: ({ isFocused, isSelected }) =>
//                     cn(
//                       "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 outline-hidden transition-colors",
//                       isSelected && "bg-primary text-primary-foreground",
//                       isFocused &&
//                         !isSelected &&
//                         "bg-accent text-accent-foreground",
//                       !isFocused &&
//                         !isSelected &&
//                         "text-popover-foreground hover:bg-accent hover:text-accent-foreground"
//                     ),
//                   singleValue: () => "text-foreground",
//                   valueContainer: () => "gap-1 flex flex-wrap items-center",
//                   clearIndicator: () =>
//                     "p-1 text-muted-foreground hover:text-foreground",
//                   dropdownIndicator: () =>
//                     "p-1 text-muted-foreground hover:text-foreground",
//                   indicatorSeparator: () => "bg-input mx-2 my-2 w-px",
//                   noOptionsMessage: () => "text-muted-foreground p-2 text-sm",
//                   loadingIndicator: () => "text-muted-foreground",
//                   loadingMessage: () => "text-muted-foreground p-2 text-sm",
//                 }}
//                 components={{
//                   LoadingIndicator: () => (
//                     <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
//                   ),
//                 }}
//               />
//               {errors.school && (
//                 <p className="text-sm text-destructive mt-1">{errors.school}</p>
//               )}
//             </div>
//             <div className="grid md:grid-cols-2 gap-4">
//               <div>
//                 <Label htmlFor="startDate">Start Date</Label>
//                 <DatePicker
//                   selectedDate={
//                     formData.startDate
//                       ? new Date(formData.startDate)
//                       : undefined
//                   }
//                   setDateFn={handleDateChange}
//                 />
//                 {errors.startDate && (
//                   <p className="text-sm text-destructive mt-1">
//                     {errors.startDate}
//                   </p>
//                 )}
//               </div>
//               <div>
//                 <Label htmlFor="graduationYear">Graduation Year</Label>
//                 <Input
//                   type="number"
//                   id="graduationYear"
//                   name="graduationYear"
//                   value={formData.graduationYear}
//                   onChange={handleChange}
//                   placeholder="Enter Graduation Year"
//                   className={errors.graduationYear ? "border-destructive" : ""}
//                 />
//                 {errors.graduationYear && (
//                   <p className="text-sm text-destructive mt-1">
//                     {errors.graduationYear}
//                   </p>
//                 )}
//               </div>
//             </div>
//             <div>
//               <Label htmlFor="gpa">GPA</Label>
//               <Input
//                 id="gpa"
//                 name="gpa"
//                 value={formData.gpa}
//                 onChange={handleChange}
//                 placeholder="Enter GPA"
//                 type="number"
//                 step="0.01"
//                 min="0"
//                 max="4"
//                 className={errors.gpa ? "border-destructive" : ""}
//               />
//               {errors.gpa && (
//                 <p className="text-sm text-destructive mt-1">{errors.gpa}</p>
//               )}
//             </div>
//             <div className="flex items-center space-x-2 mt-4">
//               <Switch
//                 id="currentlyStudying"
//                 checked={formData.currentlyStudying}
//                 onCheckedChange={(checked) => {
//                   setFormData((prev) => ({
//                     ...prev,
//                     currentlyStudying: checked,
//                   }));
//                 }}
//               />
//               <Label htmlFor="currentlyStudying">Currently studying</Label>
//             </div>
//             <div className="flex justify-end gap-2">
//               <Button
//                 variant="outline"
//                 onClick={() => {
//                   setIsAdding(false);
//                   setEditingId(null);
//                   setErrors({});
//                 }}
//               >
//                 Cancel
//               </Button>
//               <Button onClick={handleAdd} disabled={loading}>
//                 {loading
//                   ? editingId
//                     ? "Updating..."
//                     : "Adding..."
//                   : editingId
//                   ? "Update Education"
//                   : "Add Education"}
//               </Button>
//             </div>
//           </div>
//         ) : (
//           <Button
//             variant="outline"
//             className="w-full"
//             onClick={() => setIsAdding(true)}
//           >
//             <Plus className="mr-2 h-4 w-4" />
//             Add Education
//           </Button>
//         )}
//       </div>
//     </OnboardingCard>
//   );
// }
