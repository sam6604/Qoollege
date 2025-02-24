"use client";

import { useState } from "react";
import { FileIcon, UploadIcon, XIcon, DownloadIcon, CheckCircle, Search, Plus } from 'lucide-react';
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import toast from "react-hot-toast";
import { Label } from "@/components/ui/label";
import { Calendar } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox"

interface UploadedFile {
  name: string;
  size: number;
  type: string;
  uploadedAt: Date;
  url: string;
}

const TABS = [
  { id: "resume", label: "Resume" },
  { id: "education", label: "Education" },
  { id: "skills", label: "Skills" },
];

const AVAILABLE_SKILLS = [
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
];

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

  const filteredSkills = AVAILABLE_SKILLS.filter(
    (skill) =>
      !selectedSkills.includes(skill) &&
      skill.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const displaySkills = filteredSkills.length > 0 ? filteredSkills : ["No results were found"];

  const renderResumeContent = () => (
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
  );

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

  const renderSkillsContent = () => (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
        <div className="flex-1">
          <Input
            type="text"
            placeholder="Search skills"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full"
          />
        </div>
        {/* <Button className="bg-[#0F172A] hover:bg-[#0F172A]/90 w-full sm:w-auto">
          <Search className="h-4 w-4" />
          <span className="ml-2">Search</span>
        </Button> */}
      </div>

      <div className="space-y-4">
        {/* Selected Skills */}
        <div className="flex flex-wrap gap-2">
          {selectedSkills.map((skill) => (
            <div
              key={skill}
              className="flex items-center gap-2 px-3 py-1 sm:px-4 sm:py-2 bg-primary text-white rounded-full text-sm sm:text-base"
            >
              <span className="truncate max-w-[150px]">{skill}</span>
              <button
                onClick={() => removeSkill(skill)}
                className="hover:opacity-75 focus:outline-none focus:ring-2 focus:ring-white focus:ring-opacity-50"
                aria-label={`Remove ${skill}`}
              >
                <XIcon className="h-3 w-3 sm:h-4 sm:w-4" />
              </button>
            </div>
          ))}
        </div>

        {/* Available Skills */}
        <div className="flex flex-wrap gap-2">
          {displaySkills.map((skill) => (
            <div
              key={skill}
              className={skill === "No results were found" ? " text-gray-500 italic " : " flex items-center gap-2 px-3 py-1 sm:px-4 sm:py-2 border rounded-full text-sm sm:text-base "}
            >
              <span className="truncate max-w-[150px]">{skill}</span>
              {skill !== "No results were found" && (
                <button
                  onClick={() => addSkill(skill)}
                  className="text-primary hover:opacity-75 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-opacity-50"
                  aria-label={`Add ${skill}`}
                >
                  <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
                </button>
              )}

            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-4">
        <Button variant="outline">Cancel</Button>
        <Button>Update</Button>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-7xl">
      <div className="mb-6">
        <h2 className="text-lg font-medium mb-2">Education Details</h2>
        <Tabs defaultValue="resume" className="w-full">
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
            <TabsContent value="resume">
              {renderResumeContent()}
            </TabsContent>
            <TabsContent value="education">
              {renderEducationContent()}
            </TabsContent>
            <TabsContent value="skills">
              {renderSkillsContent()}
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

