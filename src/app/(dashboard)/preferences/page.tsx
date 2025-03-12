"use client";

import { useState, useEffect } from "react";
import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import type {
  PreferencesState,
  PreferencesData,
  ProfessionalSport,
} from "@/types/preferences";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import React from "react";

// Constants for dropdown options
const STATES = [
  { value: "AL", label: "Alabama" },
  { value: "AK", label: "Alaska" },
  { value: "AZ", label: "Arizona" },
  { value: "AR", label: "Arkansas" },
  { value: "CA", label: "California" },
  { value: "CO", label: "Colorado" },
  { value: "CT", label: "Connecticut" },
  { value: "DE", label: "Delaware" },
  { value: "FL", label: "Florida" },
  { value: "GA", label: "Georgia" },
  { value: "HI", label: "Hawaii" },
  { value: "ID", label: "Idaho" },
  { value: "IL", label: "Illinois" },
  { value: "IN", label: "Indiana" },
  { value: "IA", label: "Iowa" },
  { value: "KS", label: "Kansas" },
  { value: "KY", label: "Kentucky" },
  { value: "LA", label: "Louisiana" },
  { value: "ME", label: "Maine" },
  { value: "MD", label: "Maryland" },
  { value: "MA", label: "Massachusetts" },
  { value: "MI", label: "Michigan" },
  { value: "MN", label: "Minnesota" },
  { value: "MS", label: "Mississippi" },
  { value: "MO", label: "Missouri" },
  { value: "MT", label: "Montana" },
  { value: "NE", label: "Nebraska" },
  { value: "NV", label: "Nevada" },
  { value: "NH", label: "New Hampshire" },
  { value: "NJ", label: "New Jersey" },
  { value: "NM", label: "New Mexico" },
  { value: "NY", label: "New York" },
  { value: "NC", label: "North Carolina" },
  { value: "ND", label: "North Dakota" },
  { value: "OH", label: "Ohio" },
  { value: "OK", label: "Oklahoma" },
  { value: "OR", label: "Oregon" },
  { value: "PA", label: "Pennsylvania" },
  { value: "RI", label: "Rhode Island" },
  { value: "SC", label: "South Carolina" },
  { value: "SD", label: "South Dakota" },
  { value: "TN", label: "Tennessee" },
  { value: "TX", label: "Texas" },
  { value: "UT", label: "Utah" },
  { value: "VT", label: "Vermont" },
  { value: "VA", label: "Virginia" },
  { value: "WA", label: "Washington" },
  { value: "WV", label: "West Virginia" },
  { value: "WI", label: "Wisconsin" },
  { value: "WY", label: "Wyoming" },
  { value: "DC", label: "District of Columbia" },
  { value: "PR", label: "Puerto Rico" },
  { value: "CL", label: "California" },
];

const URBAN_RURAL_OPTIONS = [
  { value: "Urban", label: "Urban" },
  { value: "Suburban", label: "Suburban" },
  { value: "Rural", label: "Rural" },
];

const CAMPUS_SIZE_OPTIONS = [
  { value: "S", label: "Small (< 5,000 students)" },
  { value: "M", label: "Medium (5,000 - 15,000 students)" },
  { value: "L", label: "Large (> 15,000 students)" },
];

const GENDER_PARTICIPATION_OPTIONS = [
  { value: "Co-ed", label: "Co-ed" },
  { value: "Women Only", label: "Women Only" },
  { value: "Men Only", label: "Men Only" },
];

const DIVISION_OPTIONS = [
  { value: "D1", label: "Division I" },
  { value: "D2", label: "Division II" },
  { value: "D3", label: "Division III" },
  { value: "NAIA", label: "NAIA" },
];

interface PreferencesProps {
  onComplete: (data: PreferencesData) => void;
  onBack: () => void;
  data?: PreferencesData;
  isLoading: boolean;
}

// export default function Preferences({ onComplete, onBack, data, isLoading }: PreferencesProps) {
//   const [activeTab, setActiveTab] = useState("geography")
//   const [majorOptions, setMajorOptions] = useState<{ value: string; label: string }[]>([])
//   const [localAmenitiesOptions, setLocalAmenitiesOptions] = useState<{ value: string; label: string }[]>([])
//   const [labFacilitiesOptions, setLabFacilitiesOptions] = useState<{ value: string; label: string }[]>([])
//   const [isFetchingMajors, setIsFetchingMajors] = useState(false)
//   const [isFetchingAmenities, setIsFetchingAmenities] = useState(false)
//   const [isFetchingLabFacilities, setIsFetchingLabFacilities] = useState(false)
//   const [sportsOptions, setSportsOptions] = useState<{ value: string; label: string }[]>([])
//   const [isFetchingSports, setIsFetchingSports] = useState(false)

//   const [preferences, setPreferences] = useState<PreferencesState>({
//     geography: {
//       state: data?.geography?.state || "",
//       urbanRural: data?.geography?.urbanRural || "",
//       localAmenities: data?.geography?.localAmenities || [],
//       campusSize: data?.geography?.campusSize || "",
//     },
//     academics: {
//       major: data?.academics?.major || [],
//     },
//     financialData: {
//       budget: data?.financialData?.budget || 50000,
//       scholarships: data?.financialData?.scholarships || false,
//     },
//     campusFacilities: {
//       dormFacilities: data?.campusFacilities?.dormFacilities || false,
//       cafeteria: data?.campusFacilities?.cafeteria || false,
//       library: data?.campusFacilities?.library || false,
//       commuteServices: data?.campusFacilities?.commuteServices || false,
//       labfacilities: data?.campusFacilities?.labfacilities || [],
//     },
//     demographic: {
//       genderParticipation: data?.demographic?.genderParticipation || data?.Demographic?.genderParticipation || "",
//     },
//     athletics: {
//       professional: data?.athletics?.professional || [],
//       general: data?.athletics?.general || [],
//     },
//   })

//   useEffect(() => {
//     const fetchMajorOptions = async () => {
//       setIsFetchingMajors(true)
//       try {
//         const response = await fetch(
//           "https://qooll-backend-152891327668.us-central1.run.app/api/v1/universities/major-offerings",
//         )

//         if (!response.ok) {
//           throw new Error("Failed to fetch major options")
//         }

//         const majors: string[] = await response.json()

//         // Format the majors to match the expected format with value and label
//         const formattedMajors = majors.map((major) => ({
//           value: major.toLowerCase().replace(/\s+/g, "-"),
//           label: major,
//         }))

//         setMajorOptions(formattedMajors)
//       } catch (error) {
//         console.error("Error fetching major options:", error)
//         toast.error("Failed to load major options")
//       } finally {
//         setIsFetchingMajors(false)
//       }
//     }

//     const fetchLocalAmenities = async () => {
//       setIsFetchingAmenities(true)
//       try {
//         const response = await fetch(
//           "https://qooll-backend-152891327668.us-central1.run.app/api/v1/universities/localAmenities",
//         )

//         if (!response.ok) {
//           throw new Error("Failed to fetch local amenities")
//         }

//         const amenities: string[] = await response.json()

//         // Format the amenities to match the expected format with value and label
//         const formattedAmenities = amenities.map((amenity) => ({
//           value: amenity.toLowerCase().replace(/\s+/g, "-"),
//           label: amenity,
//         }))

//         setLocalAmenitiesOptions(formattedAmenities)
//       } catch (error) {
//         console.error("Error fetching local amenities:", error)
//         toast.error("Failed to load local amenities")
//       } finally {
//         setIsFetchingAmenities(false)
//       }
//     }

//     const fetchLabFacilities = async () => {
//       setIsFetchingLabFacilities(true)
//       try {
//         const response = await fetch(
//           "https://qooll-backend-152891327668.us-central1.run.app/api/v1/universities/LabfacilitiesType",
//         )

//         if (!response.ok) {
//           throw new Error("Failed to fetch lab facilities")
//         }

//         const facilities: string[] = await response.json()

//         // Format the facilities to match the expected format with value and label
//         const formattedFacilities = facilities.map((facility) => ({
//           value: facility.toLowerCase().replace(/\s+/g, "-"),
//           label: facility,
//         }))

//         setLabFacilitiesOptions(formattedFacilities)
//       } catch (error) {
//         console.error("Error fetching lab facilities:", error)
//         toast.error("Failed to load lab facilities")
//       } finally {
//         setIsFetchingLabFacilities(false)
//       }
//     }

//     const fetchSportsOptions = async () => {
//       setIsFetchingSports(true)
//       try {
//         const response = await fetch(
//           "https://qooll-backend-152891327668.us-central1.run.app/api/v1/universities/AllAthletics",
//         )

//         if (!response.ok) {
//           throw new Error("Failed to fetch sports options")
//         }

//         const sports: string[] = await response.json()

//         // Format the sports to match the expected format with value and label
//         const formattedSports = sports.map((sport) => ({
//           value: sport.toLowerCase().replace(/\s+/g, "-").replace(/&/g, "and"),
//           label: sport,
//         }))

//         setSportsOptions(formattedSports)
//       } catch (error) {
//         console.error("Error fetching sports options:", error)
//         toast.error("Failed to load sports options")
//       } finally {
//         setIsFetchingSports(false)
//       }
//     }

//     fetchMajorOptions()
//     fetchLocalAmenities()
//     fetchLabFacilities()
//     fetchSportsOptions()
//   }, [])

//   const [newProfessionalSport, setNewProfessionalSport] = useState<ProfessionalSport>({
//     div: "",
//     sport: "",
//   })

//   const [isSubmitting, setIsSubmitting] = useState(false)

//   const handleSubmit = async () => {
//     setIsSubmitting(true)
//     try {
//       // Format the data for submission
//       const formattedData: PreferencesData = {
//         ...preferences,
//         // Ensure demographic is capitalized to match the expected format
//         Demographic: preferences.demographic,
//       }

//       // Remove the lowercase demographic key
//       if (formattedData.demographic) {
//         delete formattedData.demographic
//       }

//       // Send the data to the server
//       const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/preferences`, {
//         method: "POST",
//         body: JSON.stringify(formattedData),
//       })

//       if (!response.ok) {
//         throw new Error("Failed to save preferences")
//       }

//       toast.success("Preferences saved successfully!")
//       onComplete(formattedData)
//     } catch (error) {
//       console.error("Error saving preferences:", error)
//       toast.error(error instanceof Error ? error.message : "Failed to save preferences")
//     } finally {
//       setIsSubmitting(false)
//     }
//   }

//   const updatePreferences = <K extends keyof PreferencesState>(
//     section: K,
//     field: keyof PreferencesState[K],
//     value: PreferencesState[K][keyof PreferencesState[K]],
//   ) => {
//     setPreferences((prev) => ({
//       ...prev,
//       [section]: {
//         ...prev[section],
//         [field]: value,
//       },
//     }))
//   }

//   const addProfessionalSport = () => {
//     if (newProfessionalSport.div && newProfessionalSport.sport) {
//       setPreferences((prev) => ({
//         ...prev,
//         athletics: {
//           ...prev.athletics,
//           professional: [...prev.athletics.professional, { ...newProfessionalSport }],
//         },
//       }))
//       setNewProfessionalSport({ div: "", sport: "" })
//     }
//   }

//   const removeProfessionalSport = (index: number) => {
//     setPreferences((prev) => ({
//       ...prev,
//       athletics: {
//         ...prev.athletics,
//         professional: prev.athletics.professional.filter((_, i) => i !== index),
//       },
//     }))
//   }

//   const toggleGeneralSport = (sport: string) => {
//     setPreferences((prev) => {
//       const currentSports = prev.athletics.general
//       return {
//         ...prev,
//         athletics: {
//           ...prev.athletics,
//           general: currentSports.includes(sport) ? currentSports.filter((s) => s !== sport) : [...currentSports, sport],
//         },
//       }
//     })
//   }

//   return (
//     <>
//        <div className="space-y-6 mt-8">
//         <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">

//         <ScrollArea className="w-full">
//         <TabsList className="w-full h-auto p-0 ">
//           <div className="flex w-full min-w-max">
//            <TabsTrigger
//               value="geography"
//               className="flex-1 px-6 py-2.5 min-w-[120px] data-[state=active]:bg-primary data-[state=active]:text-white"
//             >
//               Location
//             </TabsTrigger>
//             <TabsTrigger
//               value="academics"
//               className="flex-1 px-6 py-2.5 min-w-[120px] data-[state=active]:bg-primary data-[state=active]:text-white"
//             >
//               Academics
//             </TabsTrigger>
//             <TabsTrigger
//               value="financial"
//               className="flex-1 px-6 py-2.5 min-w-[120px] data-[state=active]:bg-primary data-[state=active]:text-white"
//             >
//               Financial
//             </TabsTrigger>
//             <TabsTrigger
//               value="facilities"
//               className="flex-1 px-6 py-2.5 min-w-[120px] data-[state=active]:bg-primary data-[state=active]:text-white"
//             >
//               Facilities
//             </TabsTrigger>
//             <TabsTrigger
//               value="demographics"
//               className="flex-1 px-6 py-2.5 min-w-[120px] data-[state=active]:bg-primary data-[state=active]:text-white"
//             >
//               Demographics
//             </TabsTrigger>
//             <TabsTrigger
//               value="athletics"
//               className="flex-1 px-6 py-2.5 min-w-[120px] data-[state=active]:bg-primary data-[state=active]:text-white"
//             >
//               Athletics
//             </TabsTrigger>
//           </div>
//         </TabsList>
//         <ScrollBar orientation="horizontal" />
//         </ScrollArea>
//          {/* Geography Section */}
//           <TabsContent value="geography" className="space-y-4 pt-2">
//             <h3 className="text-xl font-medium mb-4">Location Preferences</h3>
//             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//               <div className="space-y-2">
//                 <Label htmlFor="state" className="text-base">
//                   Preferred State
//                 </Label>
//                 <Popover>
//                   <PopoverTrigger asChild>
//                     <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10">
//                       {preferences.geography.state
//                         ? STATES.find((state) => state.value === preferences.geography.state)?.label
//                         : "Select state..."}
//                       <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
//                     </Button>
//                   </PopoverTrigger>
//                   <PopoverContent className="w-full p-0">
//                     <Command>
//                       <CommandInput placeholder="Search state..." />
//                       <CommandList>
//                         <CommandEmpty>No state found.</CommandEmpty>
//                         <CommandGroup className="max-h-60 overflow-y-auto">
//                           {STATES.map((state) => (
//                             <CommandItem
//                               key={state.value}
//                               value={state.value}
//                               className="text-sm"
//                               onSelect={() => {
//                                 updatePreferences("geography", "state", state.value)
//                               }}
//                             >
//                               <Check
//                                 className={cn(
//                                   "mr-2 h-4 w-4",
//                                   preferences.geography.state === state.value ? "opacity-100" : "opacity-0",
//                                 )}
//                               />
//                               {state.label}
//                             </CommandItem>
//                           ))}
//                         </CommandGroup>
//                       </CommandList>
//                     </Command>
//                   </PopoverContent>
//                 </Popover>
//               </div>

//               <div className="space-y-2">
//                 <Label htmlFor="urbanRural" className="text-base">
//                   Environment
//                 </Label>
//                 <Popover>
//                   <PopoverTrigger asChild>
//                     <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10">
//                       {preferences.geography.urbanRural || "Select environment..."}
//                       <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
//                     </Button>
//                   </PopoverTrigger>
//                   <PopoverContent className="w-full p-0">
//                     <Command>
//                       <CommandInput placeholder="Search environment..." />
//                       <CommandList>
//                         <CommandEmpty>No option found.</CommandEmpty>
//                         <CommandGroup>
//                           {URBAN_RURAL_OPTIONS.map((option) => (
//                             <CommandItem
//                               key={option.value}
//                               value={option.value}
//                               className="text-sm"
//                               onSelect={() => {
//                                 updatePreferences("geography", "urbanRural", option.value)
//                               }}
//                             >
//                               <Check
//                                 className={cn(
//                                   "mr-2 h-4 w-4",
//                                   preferences.geography.urbanRural === option.value ? "opacity-100" : "opacity-0",
//                                 )}
//                               />
//                               {option.label}
//                             </CommandItem>
//                           ))}
//                         </CommandGroup>
//                       </CommandList>
//                     </Command>
//                   </PopoverContent>
//                 </Popover>
//               </div>
//             </div>

//             <div className="space-y-2">
//               <Label className="text-base">Local Amenities</Label>
//               {isFetchingAmenities ? (
//                 <div className="flex items-center justify-center py-4">
//                   <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
//                   <span className="ml-2 text-sm text-muted-foreground">Loading amenities...</span>
//                 </div>
//               ) : (
//                 <div className="flex flex-wrap gap-2">
//                   {localAmenitiesOptions.map((amenity) => (
//                     <Badge
//                       key={amenity.value}
//                       variant={preferences.geography.localAmenities.includes(amenity.value) ? "default" : "outline"}
//                       className={`cursor-pointer text-sm py-1.5 px-3 ${
//                         preferences.geography.localAmenities.includes(amenity.value) ? "" : "hover:bg-primary/10"
//                       }`}
//                       onClick={() => {
//                         const current = preferences.geography.localAmenities
//                         updatePreferences(
//                           "geography",
//                           "localAmenities",
//                           current.includes(amenity.value)
//                             ? current.filter((a) => a !== amenity.value)
//                             : [...current, amenity.value],
//                         )
//                       }}
//                     >
//                       {amenity.label}
//                     </Badge>
//                   ))}
//                 </div>
//               )}
//             </div>

//             <div className="space-y-2">
//               <Label htmlFor="campusSize" className="text-base">
//                 Campus Size
//               </Label>
//               <Popover>
//                 <PopoverTrigger asChild>
//                   <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10">
//                     {preferences.geography.campusSize
//                       ? CAMPUS_SIZE_OPTIONS.find((size) => size.value === preferences.geography.campusSize)?.label
//                       : "Select campus size..."}
//                     <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
//                   </Button>
//                 </PopoverTrigger>
//                 <PopoverContent className="w-full p-0">
//                   <Command>
//                     <CommandInput placeholder="Search campus size..." />
//                     <CommandList>
//                       <CommandEmpty>No option found.</CommandEmpty>
//                       <CommandGroup>
//                         {CAMPUS_SIZE_OPTIONS.map((option) => (
//                           <CommandItem
//                             key={option.value}
//                             value={option.value}
//                             className="text-sm"
//                             onSelect={() => {
//                               updatePreferences("geography", "campusSize", option.value)
//                             }}
//                           >
//                             <Check
//                               className={cn(
//                                 "mr-2 h-4 w-4",
//                                 preferences.geography.campusSize === option.value ? "opacity-100" : "opacity-0",
//                               )}
//                             />
//                             {option.label}
//                           </CommandItem>
//                         ))}
//                       </CommandGroup>
//                     </CommandList>
//                   </Command>
//                 </PopoverContent>
//               </Popover>
//             </div>
//           </TabsContent>

//           {/* Academics Section */}
//           <TabsContent value="academics" className="space-y-4 pt-2">
//             <h3 className="text-xl font-medium mb-4">Academic Interests</h3>
//             <div className="space-y-2">
//               <Label className="text-base">Preferred Majors</Label>
//               {isFetchingMajors ? (
//                 <div className="flex items-center justify-center py-4">
//                   <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
//                   <span className="ml-2 text-sm text-muted-foreground">Loading majors...</span>
//                 </div>
//               ) : (
//                 <div className="flex flex-wrap gap-2">
//                   {majorOptions.map((major) => (
//                     <Badge
//                       key={major.value}
//                       variant={preferences.academics.major.includes(major.value) ? "default" : "outline"}
//                       className={`cursor-pointer text-sm py-1.5 px-3 ${
//                         preferences.academics.major.includes(major.value) ? "" : "hover:bg-primary/10"
//                       }`}
//                       onClick={() => {
//                         const current = preferences.academics.major
//                         updatePreferences(
//                           "academics",
//                           "major",
//                           current.includes(major.value)
//                             ? current.filter((m) => m !== major.value)
//                             : [...current, major.value],
//                         )
//                       }}
//                     >
//                       {major.label}
//                     </Badge>
//                   ))}
//                 </div>
//               )}
//             </div>
//           </TabsContent>

//           {/* Financial Section */}
//           <TabsContent value="financial" className="space-y-4 pt-2">
//             <h3 className="text-xl font-medium mb-4">Financial Considerations</h3>
//             <div className="space-y-4">
//               <div className="space-y-2">
//                 <div className="flex justify-between">
//                   <Label htmlFor="budget" className="text-base">
//                     Annual Budget
//                   </Label>
//                   <span className="text-base text-muted-foreground">
//                     ${preferences.financialData.budget.toLocaleString()}
//                   </span>
//                 </div>
//                 <Slider
//                   id="budget"
//                   min={10000}
//                   max={100000}
//                   step={1000}
//                   value={[preferences.financialData.budget]}
//                   onValueChange={(value) => {
//                     updatePreferences("financialData", "budget", value[0])
//                   }}
//                 />
//                 <div className="flex justify-between text-sm text-muted-foreground">
//                   <span>$10,000</span>
//                   <span>$100,000</span>
//                 </div>
//               </div>

//               <div className="flex items-center space-x-3">
//                 <Switch
//                   id="scholarships"
//                   className="h-5 w-9"
//                   checked={preferences.financialData.scholarships}
//                   onCheckedChange={(checked) => {
//                     updatePreferences("financialData", "scholarships", checked)
//                   }}
//                 />
//                 <Label htmlFor="scholarships" className="text-base">
//                   Interested in scholarships
//                 </Label>
//               </div>
//             </div>
//           </TabsContent>

//           {/* Campus Facilities Section */}
//           <TabsContent value="facilities" className="space-y-4 pt-2">
//             <h3 className="text-xl font-medium mb-4">Campus Facilities</h3>
//             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//               <div className="space-y-2">
//                 <div className="flex items-center space-x-3">
//                   <Checkbox
//                     id="dormFacilities"
//                     className="h-5 w-5"
//                     checked={preferences.campusFacilities.dormFacilities}
//                     onCheckedChange={(checked) => {
//                       updatePreferences("campusFacilities", "dormFacilities", !!checked)
//                     }}
//                   />
//                   <Label htmlFor="dormFacilities" className="text-base">
//                     Dorm Facilities
//                   </Label>
//                 </div>

//                 <div className="flex items-center space-x-3">
//                   <Checkbox
//                     id="cafeteria"
//                     className="h-5 w-5"
//                     checked={preferences.campusFacilities.cafeteria}
//                     onCheckedChange={(checked) => {
//                       updatePreferences("campusFacilities", "cafeteria", !!checked)
//                     }}
//                   />
//                   <Label htmlFor="cafeteria" className="text-base">
//                     Cafeteria
//                   </Label>
//                 </div>
//               </div>

//               <div className="space-y-2">
//                 <div className="flex items-center space-x-3">
//                   <Checkbox
//                     id="library"
//                     className="h-5 w-5"
//                     checked={preferences.campusFacilities.library}
//                     onCheckedChange={(checked) => {
//                       updatePreferences("campusFacilities", "library", !!checked)
//                     }}
//                   />
//                   <Label htmlFor="library" className="text-base">
//                     Library
//                   </Label>
//                 </div>

//                 <div className="flex items-center space-x-3">
//                   <Checkbox
//                     id="commuteServices"
//                     className="h-5 w-5"
//                     checked={preferences.campusFacilities.commuteServices}
//                     onCheckedChange={(checked) => {
//                       updatePreferences("campusFacilities", "commuteServices", !!checked)
//                     }}
//                   />
//                   <Label htmlFor="commuteServices" className="text-base">
//                     Commute Services
//                   </Label>
//                 </div>
//               </div>
//             </div>

//             <div className="space-y-2">
//               <Label className="text-base">Lab Facilities</Label>
//               {isFetchingLabFacilities ? (
//                 <div className="flex items-center justify-center py-4">
//                   <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
//                   <span className="ml-2 text-sm text-muted-foreground">Loading lab facilities...</span>
//                 </div>
//               ) : (
//                 <div className="flex flex-wrap gap-2">
//                   {labFacilitiesOptions.map((lab) => (
//                     <Badge
//                       key={lab.value}
//                       variant={preferences.campusFacilities.labfacilities.includes(lab.value) ? "default" : "outline"}
//                       className={`cursor-pointer text-sm py-1.5 px-3 ${
//                         preferences.campusFacilities.labfacilities.includes(lab.value) ? "" : "hover:bg-primary/10"
//                       }`}
//                       onClick={() => {
//                         const current = preferences.campusFacilities.labfacilities
//                         updatePreferences(
//                           "campusFacilities",
//                           "labfacilities",
//                           current.includes(lab.value)
//                             ? current.filter((l) => l !== lab.value)
//                             : [...current, lab.value],
//                         )
//                       }}
//                     >
//                       {lab.label}
//                     </Badge>
//                   ))}
//                 </div>
//               )}
//             </div>
//           </TabsContent>

//           {/* Demographics Section */}
//           <TabsContent value="demographics" className="space-y-4 pt-2">
//             <h3 className="text-xl font-medium mb-4">Demographics</h3>
//             <div className="space-y-2">
//               <Label htmlFor="genderParticipation" className="text-base">
//                 Gender Participation
//               </Label>
//               <Popover>
//                 <PopoverTrigger asChild>
//                   <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10">
//                     {preferences.demographic.genderParticipation || "Select option..."}
//                     <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
//                   </Button>
//                 </PopoverTrigger>
//                 <PopoverContent className="w-full p-0">
//                   <Command>
//                     <CommandInput placeholder="Search options..." />
//                     <CommandList>
//                       <CommandEmpty>No option found.</CommandEmpty>
//                       <CommandGroup>
//                         {GENDER_PARTICIPATION_OPTIONS.map((option) => (
//                           <CommandItem
//                             key={option.value}
//                             value={option.value}
//                             className="text-sm"
//                             onSelect={() => {
//                               updatePreferences("demographic", "genderParticipation", option.value)
//                             }}
//                           >
//                             <Check
//                               className={cn(
//                                 "mr-2 h-4 w-4",
//                                 preferences.demographic.genderParticipation === option.value
//                                   ? "opacity-100"
//                                   : "opacity-0",
//                               )}
//                             />
//                             {option.label}
//                           </CommandItem>
//                         ))}
//                       </CommandGroup>
//                     </CommandList>
//                   </Command>
//                 </PopoverContent>
//               </Popover>
//             </div>
//           </TabsContent>

//           {/* Athletics Section */}
//           <TabsContent value="athletics" className="space-y-6 pt-2">
//             <h3 className="text-xl font-medium mb-4">Athletics</h3>
//             <div className="space-y-4">
//               <Label className="text-base">Professional Sports</Label>

//               {preferences.athletics.professional.length > 0 && (
//                 <div className="space-y-2">
//                   {preferences.athletics.professional.map((sport, index) => (
//                     <div key={index} className="flex items-center justify-between p-2 border rounded-md">
//                       <div className="flex items-center gap-2">
//                         <Badge className="text-sm py-1 px-2.5">{sport.div}</Badge>
//                         <span>{sportsOptions.find((s) => s.value === sport.sport)?.label || sport.sport}</span>
//                       </div>
//                       <Button variant="ghost" size="sm" onClick={() => removeProfessionalSport(index)}>
//                         <X className="h-4 w-4" />
//                       </Button>
//                     </div>
//                   ))}
//                 </div>
//               )}

//               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//                 <div className="space-y-2">
//                   <Label htmlFor="division" className="text-base">
//                     Division
//                   </Label>
//                   <Popover>
//                     <PopoverTrigger asChild>
//                       <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10">
//                         {newProfessionalSport.div
//                           ? DIVISION_OPTIONS.find((div) => div.value === newProfessionalSport.div)?.label
//                           : "Select division..."}
//                         <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
//                       </Button>
//                     </PopoverTrigger>
//                     <PopoverContent className="w-full p-0">
//                       <Command>
//                         <CommandInput placeholder="Search division..." />
//                         <CommandList>
//                           <CommandEmpty>No division found.</CommandEmpty>
//                           <CommandGroup>
//                             {DIVISION_OPTIONS.map((div) => (
//                               <CommandItem
//                                 key={div.value}
//                                 value={div.value}
//                                 className="text-sm"
//                                 onSelect={() => {
//                                   setNewProfessionalSport((prev) => ({
//                                     ...prev,
//                                     div: div.value,
//                                   }))
//                                 }}
//                               >
//                                 <Check
//                                   className={cn(
//                                     "mr-2 h-4 w-4",
//                                     newProfessionalSport.div === div.value ? "opacity-100" : "opacity-0",
//                                   )}
//                                 />
//                                 {div.label}
//                               </CommandItem>
//                             ))}
//                           </CommandGroup>
//                         </CommandList>
//                       </Command>
//                     </PopoverContent>
//                   </Popover>
//                 </div>

//                 <div className="space-y-2">
//                   <Label htmlFor="sport" className="text-base">
//                     Sport
//                   </Label>
//                   <Popover>
//                     <PopoverTrigger asChild>
//                       <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10">
//                         {newProfessionalSport.sport
//                           ? sportsOptions.find((sport) => sport.value === newProfessionalSport.sport)?.label
//                           : "Select sport..."}
//                         <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
//                       </Button>
//                     </PopoverTrigger>
//                     <PopoverContent className="w-full p-0">
//                       <Command>
//                         <CommandInput placeholder="Search sport..." />
//                         <CommandList>
//                           <CommandEmpty>No sport found.</CommandEmpty>
//                           <CommandGroup>
//                             {isFetchingSports ? (
//                               <CommandItem disabled>Loading sports...</CommandItem>
//                             ) : (
//                               sportsOptions.map((sport) => (
//                                 <CommandItem
//                                   key={sport.value}
//                                   value={sport.value}
//                                   className="text-sm"
//                                   onSelect={() => {
//                                     setNewProfessionalSport((prev) => ({
//                                       ...prev,
//                                       sport: sport.value,
//                                     }))
//                                   }}
//                                 >
//                                   <Check
//                                     className={cn(
//                                       "mr-2 h-4 w-4",
//                                       newProfessionalSport.sport === sport.value ? "opacity-100" : "opacity-0",
//                                     )}
//                                   />
//                                   {sport.label}
//                                 </CommandItem>
//                               ))
//                             )}
//                           </CommandGroup>
//                         </CommandList>
//                       </Command>
//                     </PopoverContent>
//                   </Popover>
//                 </div>
//               </div>

//               <Button
//                 variant="outline"
//                 className="w-full text-sm h-10"
//                 onClick={addProfessionalSport}
//                 disabled={!newProfessionalSport.div || !newProfessionalSport.sport}
//               >
//                 <Plus className="mr-2 h-5 w-5" />
//                 Add Professional Sport
//               </Button>
//             </div>

//             <div className="space-y-2">
//               <Label className="text-base">General Sports Interest</Label>
//               {isFetchingSports ? (
//                 <div className="flex items-center justify-center py-4">
//                   <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
//                   <span className="ml-2 text-sm text-muted-foreground">Loading sports...</span>
//                 </div>
//               ) : (
//                 <div className="flex flex-wrap gap-2">
//                 {sportsOptions.map((sport) => (
//                   <Badge
//                     key={sport.value}
//                     variant={preferences.athletics.general.includes(sport.value) ? "default" : "outline"}
//                     className={`cursor-pointer text-sm py-1.5 px-3 ${
//                       preferences.athletics.general.includes(sport.value) ? "" : "hover:bg-primary/10"
//                     }`}
//                     onClick={() => toggleGeneralSport(sport.value)}
//                   >
//                     {sport.label}
//                   </Badge>
//                 ))}
//                 </div>
//               )}
//             </div>
//           </TabsContent>
//         </Tabs>
//       </div>
//     </>
//   )
// }

export default function Preferences() {
  return <div>Work in Progress</div>;
}
