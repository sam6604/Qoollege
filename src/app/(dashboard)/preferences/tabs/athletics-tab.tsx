// "use client";

// import { useState, useEffect, useRef } from "react";
// import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
// import { Button } from "@/components/ui/button";
// import { Label } from "@/components/ui/label";
// import { Badge } from "@/components/ui/badge";

// import {
//   Command,
//   CommandEmpty,
//   CommandGroup,
//   CommandInput,
//   CommandItem,
//   CommandList,
// } from "@/components/ui/command";
// import {
//   Popover,
//   PopoverContent,
//   PopoverTrigger,
// } from "@/components/ui/popover";
// import { cn } from "@/lib/utils";
// import Loader from "@/components/ui/loader";
// import { toast } from "react-hot-toast";
// import { Checkbox } from "@/components/ui/checkbox";

// const DIVISION_OPTIONS = [
//   { value: 1, label: "Division I" },
//   { value: 2, label: "Division II" },
//   { value: 3, label: "Division III" },
//   { value: 4, label: "NAIA" },
// ];

// interface CollegiateSport {
//   gender: string;
//   div: number[];
//   sport: string;
// }

// interface AthleticsPreferences {
//   collegiate: CollegiateSport[];
// }

// interface PreferencesState {
//   athletics: AthleticsPreferences;
// }

// interface AthleticsTabProps {
//   preferences: PreferencesState["athletics"];
//   updatePreferences: <K extends keyof PreferencesState>(
//     section: K,
//     field: keyof PreferencesState[K],
//     value: PreferencesState[K][keyof PreferencesState[K]]
//   ) => void;
//   onSave: () => Promise<void>;
//   hasChanges: boolean;
//   isSaving: boolean;
//   userGender?: string;
//   sports: string[];
//   isReadOnly?: boolean;
// }

// // Add gender validation
// const VALID_GENDERS = ['male', 'female', 'other', 'not specified'] as const;

// export default function AthleticsTab({
//   preferences,
//   updatePreferences,
//   onSave,
//   hasChanges,
//   isSaving,
//   userGender,
//   sports,
//   isReadOnly = false,
// }: AthleticsTabProps) {
//   const genderRef = useRef<string | undefined>(undefined);
//   const normalizedUserGender = (userGender || "male").toLowerCase();

//   console.log("[AthleticsTab] normalizedUserGender:", normalizedUserGender);
//   // Initialize collegiate array if missing
//   useEffect(() => {
//     if (!preferences.collegiate) {
//       console.log("[Init] Collegiate array missing, initializing empty array");
//       updatePreferences("athletics", "collegiate", []);
//     }
//   }, [preferences.collegiate, updatePreferences]);

//   useEffect(() => {
//     console.log("[GenderEffect] Current genderRef:", genderRef.current);
//     console.log("[GenderEffect] Incoming userGender:", userGender);
//     if (!preferences.collegiate) return;
  
//     // Filter collegiate sports that match the current gender
//     const filteredCollegiate = preferences.collegiate.filter(
//       (sport) => sport.gender.toLowerCase() === normalizedUserGender.toLowerCase()
//     );
  
//     if (filteredCollegiate.length !== preferences.collegiate.length) {
//       console.log(
//         `[GenderEffect] Gender changed or mismatch detected. Updating collegiate sports for gender: ${userGender}`,
//         filteredCollegiate
//       );
//       updatePreferences("athletics", "collegiate", filteredCollegiate);
//     }
  
//     genderRef.current = userGender;
//     console.log("[GenderEffect] genderRef updated to:", genderRef.current);
//   }, [userGender, preferences.collegiate, updatePreferences]);
  

//   // Only fallback to "male" for display purposes
//   const displayGender = userGender || "male";

//   // Form state for new sport
//   const [newCollegiateSport, setNewCollegiateSport] = useState<CollegiateSport>({
//     gender: normalizedUserGender,
//     div: [],
//     sport: "",
//   });

//   // Reset form when gender changes
//   useEffect(() => {
//     console.log(
//       `[FormResetEffect] Resetting newCollegiateSport form for gender: ${normalizedUserGender}`
//     );
//     setNewCollegiateSport({
//       gender: normalizedUserGender,
//       div: [],
//       sport: "",
//     });
//   }, [normalizedUserGender]);

//   const [divisionPopoverOpen, setDivisionPopoverOpen] = useState(false);

//   const sportsOptions = sports.map((sport) => ({
//     value: sport.toLowerCase(),
//     label: sport.charAt(0).toUpperCase() + sport.slice(1),
//   }));

//   const toggleDivision = (divValue: number) => {
//     console.log("[toggleDivision] Toggling division:", divValue);
//     setNewCollegiateSport((prev) => ({
//       ...prev,
//       div: prev.div.includes(divValue)
//         ? prev.div.filter((d) => d !== divValue)
//         : [...prev.div, divValue],
//     }));
//   };

//   const addCollegiateSport = () => {
//     console.log("[addCollegiateSport] Adding sport:", newCollegiateSport);

//     if (newCollegiateSport.div.length === 0) {
//       toast.error("Please select at least one division.");
//       return;
//     }

//     if (!newCollegiateSport.sport) {
//       toast.error("Please select a sport.");
//       return;
//     }

//     const sportLabel =
//       sportsOptions.find((s) => s.value === newCollegiateSport.sport)?.label ||
//       newCollegiateSport.sport.charAt(0).toUpperCase() +
//         newCollegiateSport.sport.slice(1);

//     const isDuplicate = (preferences.collegiate || []).some(
//       (sport) => sport.sport.toLowerCase() === sportLabel.toLowerCase()
//     );

//     if (isDuplicate) {
//       toast.error(
//         "This sport already exists. You can select multiple divisions for a sport."
//       );
//       return;
//     }

//     if ((preferences.collegiate || []).length >= 5) {
//       toast.error("You can only add up to 5 collegiate sports.");
//       return;
//     }

//     const updatedCollegiate = [
//       ...(preferences.collegiate || []),
//       { ...newCollegiateSport, sport: sportLabel },
//     ];
//     console.log("[addCollegiateSport] Updated collegiate array:", updatedCollegiate);

//     updatePreferences("athletics", "collegiate", updatedCollegiate);

//     setNewCollegiateSport({
//       gender: normalizedUserGender,
//       div: [],
//       sport: "",
//     });
//     setDivisionPopoverOpen(false);
//   };

//   const removeCollegiateSport = (index: number) => {
//     console.log("[removeCollegiateSport] Removing sport at index:", index);
//     const updatedCollegiate = (preferences.collegiate || []).filter((_, i) => i !== index);
//     console.log("[removeCollegiateSport] Updated collegiate array:", updatedCollegiate);
//     updatePreferences("athletics", "collegiate", updatedCollegiate);
//   };

//   const getDivisionLabels = (divValues: number[]) =>
//     divValues
//       .map((divValue) => DIVISION_OPTIONS.find((d) => d.value === divValue)?.label || `Division ${divValue}`)
//       .join(", ");

//   const getDivisionShortDisplay = (divValues: number[]) => {
//     if (divValues.length === 0) return "";
//     if (divValues.length === 1)
//       return DIVISION_OPTIONS.find((d) => d.value === divValues[0])?.label || `Division ${divValues[0]}`;
//     return `${divValues.length} Divisions`;
//   };

//   // Normalize and capitalize gender for display
//   const formatGenderForDisplay = (gender: string) => {
//     if (!gender) return "";
//     const normalized = gender.toLowerCase();
//     // Handle special cases
//     if (normalized === "not specified") return "Not Specified";
//     // Capitalize first letter
//     return normalized.charAt(0).toUpperCase() + normalized.slice(1);
//   };

//   return (
//     <div className="space-y-6">
//       <div className="flex justify-between items-center mb-6">
//         <h2 className="text-xl font-semibold">Athletics</h2>
//         <Button className="rounded-full" onClick={onSave} disabled={!hasChanges || isSaving}>
//           {isSaving ? (
//             <span className="flex items-center gap-2">
//               <Loader className="size-4" /> Saving...
//             </span>
//           ) : hasChanges ? (
//             "Save"
//           ) : (
//             "Saved"
//           )}
//         </Button>
//       </div>

//       <div className="space-y-4">
//         <div className="flex justify-between items-center">
//           <Label className="text-sm font-medium">Collegiate Sports</Label>
//           <span className="text-xs text-muted-foreground">
//             {(preferences.collegiate || []).length}/5 sports added
//           </span>
//         </div>

//         {(preferences.collegiate || []).length > 0 && (
//           <div className="space-y-2">
//             {preferences.collegiate!.map((sport, index) => (
//               <div key={index} className="flex items-center justify-between p-2 border rounded-md">
//                 <div className="flex items-center gap-2">
//                   <Badge className="text-sm py-1 px-2.5">{getDivisionShortDisplay(sport.div)}</Badge>
//                   <span>{sport.sport}</span>
//                   <Badge variant="outline" className="text-xs py-0.5 px-1.5">{formatGenderForDisplay(sport.gender)}</Badge>
//                 </div>
//                 <div className="flex items-center">
//                   {sport.div.length > 1 && (
//                     <span className="text-xs text-muted-foreground mr-2 hidden sm:block">
//                       {getDivisionLabels(sport.div)}
//                     </span>
//                   )}
//                   <Button variant="ghost" size="sm" onClick={() => removeCollegiateSport(index)}>
//                     <X className="h-4 w-4" />
//                   </Button>
//                 </div>
//               </div>
//             ))}
//           </div>
//         )}

//         {(preferences.collegiate || []).length < 5 ? (
//           <div className="flex flex-col md:flex-row gap-4">
//             {/* Division Selector */}
//             <div className="space-y-2 md:space-y-0 w-full md:w-[40%]">
//               <Label htmlFor="division" className="text-sm font-medium block md:mb-2">Divisions (Select multiple)</Label>
//               <Popover open={divisionPopoverOpen} onOpenChange={setDivisionPopoverOpen}>
//                 <PopoverTrigger asChild>
//                   <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10 rounded-md">
//                     {newCollegiateSport.div.length > 0
//                       ? `${newCollegiateSport.div.length} division${newCollegiateSport.div.length > 1 ? "s" : ""} selected`
//                       : "Select divisions..."}
//                     <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
//                   </Button>
//                 </PopoverTrigger>
//                 <PopoverContent className="p-0" align="start">
//                   <Command className="w-full">
//                     <CommandInput placeholder="Search divisions..." />
//                     <CommandList>
//                       <CommandEmpty>No division found.</CommandEmpty>
//                       <CommandGroup>
//                         {DIVISION_OPTIONS.map((div) => (
//                           <CommandItem key={div.value} value={div.label} className="text-sm p-0">
//                             <label className="flex items-center w-full cursor-pointer px-2 py-2 gap-2">
//                               <Checkbox
//                                 checked={newCollegiateSport.div.includes(div.value)}
//                                 onCheckedChange={() => toggleDivision(div.value)}
//                               />
//                               <span>{div.label}</span>
//                             </label>
//                           </CommandItem>
//                         ))}
//                       </CommandGroup>
//                     </CommandList>
//                   </Command>
//                 </PopoverContent>
//               </Popover>
//             </div>

//             {/* Sport Selector */}
//             <div className="space-y-2 md:space-y-0 w-full md:w-[40%]">
//               <Label htmlFor="sport" className="text-sm font-medium block md:mb-2">Sport</Label>
//               <Popover>
//                 <PopoverTrigger asChild>
//                   <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10 rounded-md">
//                     {newCollegiateSport.sport
//                       ? sportsOptions.find((s) => s.value === newCollegiateSport.sport)?.label
//                       : "Select sport..."}
//                     <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
//                   </Button>
//                 </PopoverTrigger>
//                 <PopoverContent className="p-0" align="start">
//                   <Command className="w-full">
//                     <CommandInput placeholder="Search sport..." />
//                     <CommandList>
//                       <CommandEmpty>No sport found.</CommandEmpty>
//                       <CommandGroup>
//                         {sportsOptions.map((sport) => (
//                           <CommandItem
//                             key={sport.value}
//                             value={sport.value}
//                             className="text-sm"
//                             onSelect={() => {
//                               console.log("[SportSelect] Selected sport:", sport.value);
//                               setNewCollegiateSport((prev) => ({ ...prev, sport: sport.value }));
//                               document.body.click();
//                             }}
//                           >
//                             <Check
//                               className={cn(
//                                 "mr-2 h-4 w-4",
//                                 newCollegiateSport.sport === sport.value ? "opacity-100" : "opacity-0"
//                               )}
//                             />
//                             {sport.label}
//                           </CommandItem>
//                         ))}
//                       </CommandGroup>
//                     </CommandList>
//                   </Command>
//                 </PopoverContent>
//               </Popover>
//             </div>

//             {/* Add Sport Button */}
//             <div className="w-full md:w-[20%] md:self-end">
//               <Button
//                 variant={newCollegiateSport.div.length === 0 || !newCollegiateSport.sport ? "outline" : "default"}
//                 className="w-full text-sm h-10 rounded-full"
//                 onClick={addCollegiateSport}
//                 disabled={newCollegiateSport.div.length === 0 || !newCollegiateSport.sport}
//               >
//                 <Plus className="mr-2 h-5 w-5" />
//                 Add Sport
//               </Button>
//             </div>
//           </div>
//         ) : (
//           <div className="p-4 border border-dashed rounded-md text-center">
//             <p className="text-muted-foreground">Maximum limit of 5 sports reached.</p>
//             <p className="text-xs text-muted-foreground mt-1">Remove a sport to add a different one.</p>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// }






"use client";

import { useState, useEffect, useRef } from "react";
import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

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
import { cn } from "@/lib/utils";
import Loader from "@/components/ui/loader";
import { toast } from "react-hot-toast";
import { Checkbox } from "@/components/ui/checkbox";

const DIVISION_OPTIONS = [
  { value: 1, label: "Division I" },
  { value: 2, label: "Division II" },
  { value: 3, label: "Division III" },
  { value: 4, label: "NAIA" },
];

interface CollegiateSport {
  gender: string;
  div: number[];
  sport: string;
}

interface AthleticsPreferences {
  collegiate: CollegiateSport[];
}

interface PreferencesState {
  athletics: AthleticsPreferences;
}

interface AthleticsTabProps {
  preferences: PreferencesState["athletics"];
  updatePreferences: <K extends keyof PreferencesState>(
    section: K,
    field: keyof PreferencesState[K],
    value: PreferencesState[K][keyof PreferencesState[K]]
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
  userGender?: string;
  sports: string[];
  isReadOnly?: boolean;
}

// Add gender validation
const VALID_GENDERS = ['male', 'female', 'other', 'not specified'] as const;

// helper to normalize gender consistently
const normalizeGender = (gender: string | undefined) => {
  if (!gender) return "male"; // fallback to male
  return gender.trim().toLowerCase();
};

export default function AthleticsTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
  userGender,
  sports,
  isReadOnly = false,
}: AthleticsTabProps) {
  const genderRef = useRef<string | undefined>(undefined);
  const normalizedUserGender = normalizeGender(userGender); // changed to use helper for consistency

  console.log("[AthleticsTab] normalizedUserGender:", normalizedUserGender);
  // Initialize collegiate array if missing
  useEffect(() => {
    if (!preferences.collegiate) {
      console.log("[Init] Collegiate array missing, initializing empty array");
      updatePreferences("athletics", "collegiate", []);
    }
  }, [preferences.collegiate, updatePreferences]);

  useEffect(() => {
    console.log("[GenderEffect] Current genderRef:", genderRef.current);
    console.log("[GenderEffect] Incoming userGender:", userGender);
    if (!preferences.collegiate) return;
  
    // Use normalizeGender helper to compare correctly for all gender values 
    const filteredCollegiate = preferences.collegiate.filter(
      (sport) => normalizeGender(sport.gender) === normalizedUserGender
    );
  
    if (filteredCollegiate.length !== preferences.collegiate.length) {
      console.log(
        `[GenderEffect] Gender changed or mismatch detected. Updating collegiate sports for gender: ${userGender}`,
        filteredCollegiate
      );
      updatePreferences("athletics", "collegiate", filteredCollegiate);
    }
  
    genderRef.current = userGender;
    console.log("[GenderEffect] genderRef updated to:", genderRef.current);
  }, [userGender, preferences.collegiate, updatePreferences]);
  

  // Only fallback to "male" for display purposes
  const displayGender = userGender || "male";

  // Form state for new sport
  const [newCollegiateSport, setNewCollegiateSport] = useState<CollegiateSport>({
    gender: normalizedUserGender, // use normalized gender 
    div: [],
    sport: "",
  });

  // Reset form when gender changes
  useEffect(() => {
    console.log(
      `[FormResetEffect] Resetting newCollegiateSport form for gender: ${normalizedUserGender}`
    );
    setNewCollegiateSport({
      gender: normalizedUserGender, // use normalized gender 
      div: [],
      sport: "",
    });
  }, [normalizedUserGender]);

  const [divisionPopoverOpen, setDivisionPopoverOpen] = useState(false);

  const sportsOptions = sports.map((sport) => ({
    value: sport.toLowerCase(),
    label: sport.charAt(0).toUpperCase() + sport.slice(1),
  }));

  const toggleDivision = (divValue: number) => {
    console.log("[toggleDivision] Toggling division:", divValue);
    setNewCollegiateSport((prev) => ({
      ...prev,
      div: prev.div.includes(divValue)
        ? prev.div.filter((d) => d !== divValue)
        : [...prev.div, divValue],
    }));
  };

  const addCollegiateSport = () => {
    console.log("[addCollegiateSport] Adding sport:", newCollegiateSport);

    if (newCollegiateSport.div.length === 0) {
      toast.error("Please select at least one division.");
      return;
    }

    if (!newCollegiateSport.sport) {
      toast.error("Please select a sport.");
      return;
    }

    const sportLabel =
      sportsOptions.find((s) => s.value === newCollegiateSport.sport)?.label ||
      newCollegiateSport.sport.charAt(0).toUpperCase() +
        newCollegiateSport.sport.slice(1);

    const isDuplicate = (preferences.collegiate || []).some(
      (sport) => sport.sport.toLowerCase() === sportLabel.toLowerCase()
    );

    if (isDuplicate) {
      toast.error(
        "This sport already exists. You can select multiple divisions for a sport."
      );
      return;
    }

    if ((preferences.collegiate || []).length >= 5) {
      toast.error("You can only add up to 5 collegiate sports.");
      return;
    }

    const updatedCollegiate = [
      ...(preferences.collegiate || []),
      { ...newCollegiateSport, sport: sportLabel },
    ];
    console.log("[addCollegiateSport] Updated collegiate array:", updatedCollegiate);

    updatePreferences("athletics", "collegiate", updatedCollegiate);

    setNewCollegiateSport({
      gender: normalizedUserGender, // use normalized gender 
      div: [],
      sport: "",
    });
    setDivisionPopoverOpen(false);
  };

  const removeCollegiateSport = (index: number) => {
    console.log("[removeCollegiateSport] Removing sport at index:", index);
    const updatedCollegiate = (preferences.collegiate || []).filter((_, i) => i !== index);
    console.log("[removeCollegiateSport] Updated collegiate array:", updatedCollegiate);
    updatePreferences("athletics", "collegiate", updatedCollegiate);
  };

  const getDivisionLabels = (divValues: number[]) =>
    divValues
      .map((divValue) => DIVISION_OPTIONS.find((d) => d.value === divValue)?.label || `Division ${divValue}`)
      .join(", ");

  const getDivisionShortDisplay = (divValues: number[]) => {
    if (divValues.length === 0) return "";
    if (divValues.length === 1)
      return DIVISION_OPTIONS.find((d) => d.value === divValues[0])?.label || `Division ${divValues[0]}`;
    return `${divValues.length} Divisions`;
  };

  // Normalize and capitalize gender for display
  const formatGenderForDisplay = (gender: string) => {
    if (!gender) return "";
    const normalized = normalizeGender(gender); // use normalizeGender helper 
    // Handle special cases
    if (normalized === "not specified") return "Not Specified";
    if (normalized === "coed") return "Coed";
    // Capitalize first letter
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Athletics</h2>
        <Button className="rounded-full" onClick={onSave} disabled={!hasChanges || isSaving}>
          {isSaving ? (
            <span className="flex items-center gap-2">
              <Loader className="size-4" /> Saving...
            </span>
          ) : hasChanges ? (
            "Save"
          ) : (
            "Saved"
          )}
        </Button>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <Label className="text-sm font-medium">Collegiate Sports</Label>
          <span className="text-xs text-muted-foreground">
            {(preferences.collegiate || []).length}/5 sports added
          </span>
        </div>

        {(preferences.collegiate || []).length > 0 && (
          <div className="space-y-2">
            {preferences.collegiate!.map((sport, index) => (
              <div key={index} className="flex items-center justify-between p-2 border rounded-md">
                <div className="flex items-center gap-2">
                  <Badge className="text-sm py-1 px-2.5">{getDivisionShortDisplay(sport.div)}</Badge>
                  <span>{sport.sport}</span>
                  <Badge variant="outline" className="text-xs py-0.5 px-1.5">{formatGenderForDisplay(sport.gender)}</Badge>
                </div>
                <div className="flex items-center">
                  {sport.div.length > 1 && (
                    <span className="text-xs text-muted-foreground mr-2 hidden sm:block">
                      {getDivisionLabels(sport.div)}
                    </span>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => removeCollegiateSport(index)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {(preferences.collegiate || []).length < 5 ? (
          <div className="flex flex-col md:flex-row gap-4">
            {/* Division Selector */}
            <div className="space-y-2 md:space-y-0 w-full md:w-[40%]">
              <Label htmlFor="division" className="text-sm font-medium block md:mb-2">Divisions (Select multiple)</Label>
              <Popover open={divisionPopoverOpen} onOpenChange={setDivisionPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10 rounded-md">
                    {newCollegiateSport.div.length > 0
                      ? `${newCollegiateSport.div.length} division${newCollegiateSport.div.length > 1 ? "s" : ""} selected`
                      : "Select divisions..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0" align="start">
                  <Command className="w-full">
                    <CommandInput placeholder="Search divisions..." />
                    <CommandList>
                      <CommandEmpty>No division found.</CommandEmpty>
                      <CommandGroup>
                        {DIVISION_OPTIONS.map((div) => (
                          <CommandItem key={div.value} value={div.label} className="text-sm p-0">
                            <label className="flex items-center w-full cursor-pointer px-2 py-2 gap-2">
                              <Checkbox
                                checked={newCollegiateSport.div.includes(div.value)}
                                onCheckedChange={() => toggleDivision(div.value)}
                              />
                              <span>{div.label}</span>
                            </label>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* Sport Selector */}
            <div className="space-y-2 md:space-y-0 w-full md:w-[40%]">
              <Label htmlFor="sport" className="text-sm font-medium block md:mb-2">Sport</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10 rounded-md">
                    {newCollegiateSport.sport
                      ? sportsOptions.find((s) => s.value === newCollegiateSport.sport)?.label
                      : "Select sport..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0" align="start">
                  <Command className="w-full">
                    <CommandInput placeholder="Search sport..." />
                    <CommandList>
                      <CommandEmpty>No sport found.</CommandEmpty>
                      <CommandGroup>
                        {sportsOptions.map((sport) => (
                          <CommandItem
                            key={sport.value}
                            value={sport.value}
                            className="text-sm"
                            onSelect={() => {
                              console.log("[SportSelect] Selected sport:", sport.value);
                              setNewCollegiateSport((prev) => ({ ...prev, sport: sport.value }));
                              document.body.click();
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                newCollegiateSport.sport === sport.value ? "opacity-100" : "opacity-0"
                              )}
                            />
                            {sport.label}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* Add Sport Button */}
            <div className="w-full md:w-[20%] md:self-end">
              <Button
                variant={newCollegiateSport.div.length === 0 || !newCollegiateSport.sport ? "outline" : "default"}
                className="w-full text-sm h-10 rounded-full"
                onClick={addCollegiateSport}
                disabled={newCollegiateSport.div.length === 0 || !newCollegiateSport.sport}
              >
                <Plus className="mr-2 h-5 w-5" />
                Add Sport
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-4 border border-dashed rounded-md text-center">
            <p className="text-muted-foreground">Maximum limit of 5 sports reached.</p>
            <p className="text-xs text-muted-foreground mt-1">Remove a sport to add a different one.</p>
          </div>
        )}
      </div>
    </div>
  );
}