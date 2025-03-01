"use client";

import { useState, useEffect } from "react";
import { FileIcon, UploadIcon, XIcon, DownloadIcon, CheckCircle, Search, X, Plus } from 'lucide-react';
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import toast from "react-hot-toast";
import { Label } from "@/components/ui/label";
import { Calendar } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox"
import { fetchWithAuth } from "@/lib/api";

interface UploadedFile {
  name: string;
  size: number;
  type: string;
  uploadedAt: Date;
  url: string;
}

interface Tag {
  id: string;
  name: string;
  selected: boolean;
}

interface Activity {
  id: string;
  name: string;
  selected: boolean;
}

const TABS = [
  { id: "education", label: "Education" },
  { id: "interests", label: "Interests" },
  { id: "activities", label: "Extra Activities" },
];

{/*const AVAILABLE_SKILLS = [
  "Freelancing",
  "Graphic Design",
  "Arts",
  "Computer Arts",
  "Sports",
  "Programming",
  "Web Design",
  "UI/UX Design",
  "Digital Marketing",
  "Photography",
  "Videography",
  "Motion Graphics",
  "Illustration",
  "Animation",
  "Content Writing",
  "Copywriting",
  "SEO",
  "Social Media Management",
  "Project Management",
  "Data Analysis",
  "Cybersecurity",
  "Cloud Computing",
  "DevOps",
  "Game Development",
  "3D Modeling",
  "Blockchain Development",
  "Artificial Intelligence",
  "Machine Learning",
  "AR/VR Development",
  "Software Development",
  "Mobile App Development",
  "Product Management",
  "Sales",
  "Marketing",
  "Branding",
  "Public Speaking",
  "Business Strategy",
  "Entrepreneurship",
  "Consulting",
  "Finance",
  "Investing",
  "Accounting",
  "HR & Recruitment",
  "Leadership",
  "Customer Service",
  "Legal Consulting",
  "Medical & Healthcare",
  "Engineering",
  "Architecture",
  "Interior Design",
  "Fashion Design",
  "Music Production",
  "Acting",
  "Voice Over",
  "Video Editing",
  "Scriptwriting",
  "E-commerce",
  "Dropshipping",
  "Affiliate Marketing",
  "Game Streaming",
  "Podcasting",
  "Event Planning",
  "Personal Training",
  "Nutrition",
  "Life Coaching",
  "Psychology",
  "Education & Teaching",
  "Language Translation",
  "Sign Language",
  "Carpentry",
  "Automotive Repair",
  "Plumbing",
  "Electrical Work",
  "Welding",
  "Survival Skills",
  "Agriculture",
  "Gardening",
  "Culinary Arts",
  "Bartending",
  "Mixology",
  "Yoga Instruction",
  "Meditation Coaching",
  "Tattoo Art",
  "Sculpting"
];*/}

export default function ResumeUpload() {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentlyStudying, setCurrentlyStudying] = useState(false)

  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
  const ALLOWED_TYPES = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

  const validateFile = (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast({
        variant: "destructive",
        title: "Invalid file format",
        description: "Please upload only PDF or DOCX files.",
      });
      return false;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: "File size should be less than 5MB.",
      });
      return false;
    }

    return true;
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (validateFile(file)) {
      const newFile: UploadedFile = {
        name: file.name,
        size: file.size,
        type: file.type,
        uploadedAt: new Date(),
        url: URL.createObjectURL(file),
      };

      setFiles([newFile]);
      toast({
        title: "File uploaded successfully",
        description: "Your resume has been uploaded.",
      });
    }
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (!file) return;

    if (validateFile(file)) {
      const newFile: UploadedFile = {
        name: file.name,
        size: file.size,
        type: file.type,
        uploadedAt: new Date(),
        url: URL.createObjectURL(file),
      };

      setFiles([newFile]);
      toast.success("Your resume has been uploaded.")
    }
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
  };

  const removeFile = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
    toast({
      title: "File removed",
      description: "The file has been removed.",
    });
  };

  const downloadFile = (url: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const addSkill = (skill: string) => {
    if (!selectedSkills.includes(skill)) {
      setSelectedSkills([...selectedSkills, skill]);
    }
  };

  const removeSkill = (skill: string) => {
    setSelectedSkills(selectedSkills.filter((s) => s !== skill));
  };
  {/*
  const filteredSkills = AVAILABLE_SKILLS.filter(
    (skill) =>
      !selectedSkills.includes(skill) &&
      skill.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const displaySkills = filteredSkills.length > 0 ? filteredSkills : ["No results were found"];
*/}
  {/*const renderResumeContent = () => (
    <div className="border rounded-lg p-4 sm:p-6" onDrop={handleDrop} onDragOver={handleDragOver}>
      {files.length > 0 ? (
        <div className="space-y-3">
          {files.map((file, index) => (
            <div
              key={index}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:p-4 border rounded-lg bg-white gap-3 sm:gap-4"
            >
              <div className="flex items-start sm:items-center gap-3">
                <FileIcon className="h-6 w-6 text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-medium text-primary truncate">{file.name}</h3>
                  <p className="text-xs sm:text-sm text-gray-500">
                    Uploaded on {format(file.uploadedAt, "do MMM, yyyy")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-9 sm:ml-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => downloadFile(file.url, file.name)}
                >
                  <DownloadIcon className="h-4 w-4" />
                  <span className="sr-only">Download file</span>
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeFile(index)}>
                  <XIcon className="h-4 w-4" />
                  <span className="sr-only">Remove file</span>
                </Button>
                <CheckCircle className="h-5 w-5 text-primary shrink-0" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-6">
          <input type="file" id="file-upload" className="hidden" accept=".pdf,.docx" onChange={handleFileUpload} multiple />
          <label
            htmlFor="file-upload"
            className="cursor-pointer inline-flex items-center gap-2 text-sm text-primary hover:text-primary/90"
          >
            <UploadIcon className="h-5 w-5" />
            <span>Upload New</span>
          </label>
          <p className="mt-2 text-sm text-muted-foreground">Drag and drop files here or click to upload</p>
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-4 sm:mt-6">
          <input
            type="file"
            id="file-upload-new"
            className="hidden"
            accept=".pdf,.docx"
            onChange={handleFileUpload}
            multiple
          />
          <label
            htmlFor="file-upload-new"
            className="cursor-pointer inline-flex items-center gap-2 text-sm text-primary hover:text-primary/90"
          >
            <UploadIcon className="h-4 w-4" />
            <span>Upload New</span>
          </label>
        </div>
      )}
    </div>
  );*/}

  const renderEducationContent = () => (
    <div className="w-full max-w-8xl mx-auto px-4">
      <form className="space-y-6">
        {/* School/College */}
        <div className="space-y-2">
          <Label htmlFor="school" className="text-sm font-medium text-gray-700">
            School/College
          </Label>
          <Input id="school" placeholder="Search or Enter School/College" className="w-full bg-gray-50" />
        </div>

        {/* Degree and Field */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="degree" className="text-sm font-medium text-gray-700">
              Degree Title
            </Label>
            <Input id="degree" placeholder="Enter Degree Title" className="w-full bg-gray-50" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="field" className="text-sm font-medium text-gray-700">
              Field of Study
            </Label>
            <Input id="field" placeholder="Enter Field of Study" className="w-full bg-gray-50" />
          </div>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="startDate" className="text-sm font-medium text-gray-700">
              Start Date
            </Label>
            <div className="relative">
              <Input id="startDate" placeholder="MM/DD/YYYY" className="w-full bg-gray-50" />
              <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="endDate" className="text-sm font-medium text-gray-700">
              End Date
            </Label>
            <div className="relative">
              <Input id="endDate" placeholder="MM/DD/YYYY" className="w-full bg-gray-50" disabled={currentlyStudying} />
              <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            </div>
          </div>
        </div>

        {/* Currently Studying Checkbox */}
        <div className="flex items-center space-x-2">
          <Checkbox
            id="currentlyStudying"
            checked={currentlyStudying}
            onCheckedChange={(checked) => setCurrentlyStudying(checked as boolean)}
          />
          <Label htmlFor="currentlyStudying" className="text-sm font-medium leading-none cursor-pointer">
            Currently studying
          </Label>
        </div>

        {/* Add Button */}
        <Button type="button" className="w-full sm:w-auto">
          <span className="mr-2">+</span> Add
        </Button>
      </form>

    </div>
  );

  const [tagLoading, setTagLoading] = useState(false);
  const [searchTag, setSearchTag] = useState("");
  const [tags, setTags] = useState<Tag[]>([]);

  // Fetch interests and user-selected interests
  useEffect(() => {
    const fetchInterests = async () => {
      setTagLoading(true);
      try {
        const interestsResponse = await fetch(process.env.NEXT_PUBLIC_API_URL + `/api/v1/interests/`);
        if (!interestsResponse.ok) throw new Error("Failed to fetch interests");
        const interestsData = await interestsResponse.json();

        const selectedResponse = await fetchWithAuth(process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-interest/me`);
        if (!selectedResponse.ok) throw new Error("Failed to fetch user interests");
        const selectedData = await selectedResponse.json();

        const selectedIds = new Set(selectedData.map((item: { id: string }) => item.id));
        const mergedTags = interestsData.map((item: { id: string; name: string }) => ({
          ...item,
          selected: selectedIds.has(item.id),
        }));

        setTags(mergedTags);
      } catch (error: any) {
        console.error("Error fetching interests:", error.message);
      } finally {
        setTagLoading(false);
      }
    };

    fetchInterests();
  }, []);

  // Function to select/unselect an interest
  const toggleTag = async (tag: Tag) => {
    try {
      const url = tag.selected
        ? `/api/v1/user-interest/unselect`
        : `/api/v1/user-interest/select`;
      const method = tag.selected ? "DELETE" : "POST";

      const response = await fetchWithAuth(process.env.NEXT_PUBLIC_API_URL + url, {
        method,
        body: JSON.stringify([tag.id]),
      });

      if (!response.ok) throw new Error(`Failed to ${tag.selected ? "unselect" : "select"} interest`);

      setTags(tags.map((t) => (t.id === tag.id ? { ...t, selected: !t.selected } : t)));
    } catch (error: any) {
      console.error(`Error ${tag.selected ? "unselecting" : "selecting"} interest:`, error.message);
    }
  };

  const filteredTags = tags
    .filter((tag) => !tag.selected && tag.name.toLowerCase().includes(searchTag.toLowerCase()))
    .slice(0, 15);
    
  const renderInterestsContent = () => (
    <>
      <div className="w-full max-w-8xl mx-auto px-4 py-2 space-y-6">
        {/* <div className="text-center space-y-2">
          <p className="text-gray-600 text-sm sm:text-base">Search tags you are interested in.</p>
        </div> */}

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <Input
              type="text"
              placeholder="Search"
              className="pl-9 w-full"
              value={searchTag}
              onChange={(e) => setSearchTag(e.target.value)}
            />
          </div>
        </div>

        {/* Selected Interests */}
        {tags.some((tag) => tag.selected) && (
          <div className="space-y-2">
            <h3 className="text-lg font-medium">Selected Interests</h3>
            <div className="flex flex-wrap gap-2">
              {tags
                .filter((tag) => tag.selected)
                .map((tag) => (
                  <Button
                    key={tag.id}
                    variant="outline"
                    onClick={() => toggleTag(tag)}
                    className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-[#4169E1] text-white border-transparent hover:bg-[#2851db]"
                  >
                    {tag.name} <X className="ml-2 h-4 w-4" />
                  </Button>
                ))}
            </div>
          </div>
        )}

        {/* Unselected Interests */}
        <div className="space-y-2">
          <h3 className="text-lg font-medium">Explore Interests</h3>
          {filteredTags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {filteredTags.map((tag) => (
                <Button
                  key={tag.id}
                  variant="outline"
                  onClick={() => toggleTag(tag)}
                  className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50"
                >
                  {tag.name} <Plus className="ml-2 h-4 w-4" />
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">No interests found with this keyword.</p>
          )}
        </div>
      </div>
    </>
  );

  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activities, setActivities] = useState<Activity[]>([]);

  // Fetch extra activities and user-selected activities
  useEffect(() => {
    const fetchActivities = async () => {
      setLoading(true);
      try {
        // Fetch all available activities
        const activitiesResponse = await fetch(process.env.NEXT_PUBLIC_API_URL + `/api/v1/activities/`);
        if (!activitiesResponse.ok) throw new Error("Failed to fetch activities");
        const activitiesData = await activitiesResponse.json();

        // Fetch user's selected activities
        const selectedResponse = await fetchWithAuth(process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-activity/me`);
        if (!selectedResponse.ok) throw new Error("Failed to fetch user activities");
        const selectedData = await selectedResponse.json();

        // Create a set of selected IDs for quick lookup
        const selectedIds = new Set(selectedData.map((item: { id: string }) => item.id));

        // Merge activities with selection status
        const mergedActivities = activitiesData.map((item: { id: string; name: string }) => ({
          ...item,
          selected: selectedIds.has(item.id),
        }));

        setActivities(mergedActivities);
      } catch (error: any) {
        console.error("Error fetching activities:", error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchActivities();
  }, []);

  // Function to select an activity
  const selectActivity = async (activity: Activity) => {
    if (activity.selected) return;

    try {
      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-activity/select`,
        {
          method: "POST",
          body: JSON.stringify([activity.id]),
        }
      );

      if (!response.ok) throw new Error("Failed to select activity");

      setActivities(activities.map((a) => (a.id === activity.id ? { ...a, selected: true } : a)));
    } catch (error: any) {
      console.error("Error selecting activity:", error.message);
    }
  };

  // Function to unselect an activity
  const unselectActivity = async (activity: Activity) => {
    try {
      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-activity/unselect`,
        {
          method: "DELETE",
          body: JSON.stringify([activity.id]),
        }
      );

      if (!response.ok) throw new Error("Failed to unselect activity");

      setActivities(activities.map((a) => (a.id === activity.id ? { ...a, selected: false } : a)));
    } catch (error: any) {
      console.error("Error unselecting activity:", error.message);
    }
  };

  // Function to toggle between selecting and unselecting
  const toggleActivity = (activity: Activity) => {
    if (!activity.selected) {
      selectActivity(activity);
    } else {
      unselectActivity(activity);
    }
  };

  // Separate selected and unselected activities
  const selectedActivities = activities.filter((activity) => activity.selected);
  const filteredActivities = searchTerm
    ? activities.filter((activity) => !activity.selected && activity.name.toLowerCase().includes(searchTerm.toLowerCase()))
    : activities.filter((activity, index) => !activity.selected && index < 15);

  const renderActivityContent = () => (
    <>
      <div className="w-full max-w-8xl mx-auto px-4 py-2 space-y-6">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <Input type="text" placeholder="Search" className="pl-9 w-full" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
        </div>

        {/* Selected Activities */}
        {selectedActivities.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-lg font-medium">Selected Activities</h3>
            <div className="flex flex-wrap gap-2">
              {selectedActivities.map((activity) => (
                <Button
                  key={activity.id}
                  variant="outline"
                  onClick={() => toggleActivity(activity)}
                  className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-[#4169E1] text-white border-transparent hover:bg-[#2851db]"
                >
                  {activity.name} <X className="ml-2 h-4 w-4" />
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Unselected Activities (Visible + Search Results) */}
        <div className="space-y-2">
          <h3 className="text-lg font-medium">Explore Activities</h3>
          {filteredActivities.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {filteredActivities.map((activity) => (
                <Button
                  key={activity.id}
                  variant="outline"
                  onClick={() => toggleActivity(activity)}
                  className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50"
                >
                  {activity.name} <Plus className="ml-2 h-4 w-4" />
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">No activities found with this keyword.</p>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div className="w-full max-w-7xl">
      <div className="mb-6">
        <h2 className="text-lg font-medium mb-2">Education Details</h2>
        <Tabs defaultValue="education" className="w-full">
          <TabsList className="bg-transparent data-[state=active]:bg-transparent">
            {TABS.map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="data-[state=active]:shadow-none data-[state=active]:border-b-2 border-b-primary rounded-none"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="mt-6">

            <TabsContent value="education">
              {renderEducationContent()}
            </TabsContent>
            <TabsContent value="interests">
              {renderInterestsContent()}
            </TabsContent>
            <TabsContent value="activities">
              {renderActivityContent()}
            </TabsContent>
          </div>
        </Tabs>
      </div>

      {/* <div className="mt-6 flex justify-end gap-4">
        <Button variant="outline">Cancel</Button>
        <Button>Update</Button>
      </div> */}
    </div>
  );
}

