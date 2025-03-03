"use client";
import { useState, useEffect } from "react";
import {
  Building2,
  Search,
  MapPin,
  ChevronDown,
  Phone,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { StudentCosts } from "@/components/dashboard/universities/student-costs";
import { SearchResult } from "@/components/dashboard/universities/search-results";
import { University } from "@/types/university";
import { useParams } from "next/navigation";
import Link from "next/link";

export default function UniversityProfile() {
  const [universities, setUniversities] = useState<University>();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const params = useParams();
  const universityId = params?.id as string;
  const [isOpen, setIsOpen] = useState(true);
  useEffect(() => {
    if (!universityId) {
      console.warn("University ID not found. Skipping API call.");
      return;
    }

    async function fetchUniversity() {
      try {
        console.log("Fetching university data for ID:", universityId);

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/universities/${universityId}`
        );

        if (!response.ok) {
          throw new Error(
            `Failed to fetch university data. Status: ${response.status}`
          );
        }

        const data: University = await response.json();
        setUniversities(data);
      } catch (err) {
        console.error("Error fetching university data:", err);
        setError("Failed to load university data. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    fetchUniversity();
  }, [universityId]);

  useEffect(() => {
    console.log("Updated universities state:", universities);
  }, [universities]);

  if (loading) return <p>Loading...</p>;
  if (error) return <p className="text-red-500">{error}</p>;
  const descriptionString = universities?.description.join(" ");
  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8">
      {/* Hero Section */}
      <div className="relative rounded-2xl overflow-hidden mb-8">
        <img
          src={universities?.universityMedia.dashboardPhoto}
          alt="The Open University campus"
          className="w-full h-[200px] md:h-[300px] lg:h-[400px] object-cover"
        />

        {/* Overlay Content */}
        {/* <div className="absolute top-4 right-4 flex flex-col md:flex-row gap-2 md:gap-4">
          <div className="bg-white/90 backdrop-blur rounded-lg px-4 py-2 text-sm flex items-center gap-2">
            Size: <span className="text-blue-600 font-medium">Large</span>
          </div>
          <div className="bg-white/90 backdrop-blur rounded-lg px-4 py-2 text-sm flex items-center gap-2">
            Ranking: <span className="text-blue-600 font-medium">22nd</span>
          </div>
        </div> */}

        {/* University Logo */}
        <div className="absolute bottom-4 left-4 bg-white rounded-lg p-4 w-24 h-24 md:w-32 md:h-32 opacity-70">
          <img
            src={universities?.universityMedia.logo}
            alt="University logo"
            className="w-full h-full object-contain"
          />
        </div>

        {/* Status Badges */}
        <div className="absolute bottom-4 right-4 flex gap-2">
          <div className="bg-white/90 backdrop-blur rounded-lg px-3 py-1.5 text-sm flex items-center gap-2">
            <Building2 className="w-4 h-4" />
            {universities?.academicData.typeOfSchool}
          </div>
          <div className="bg-white/90 backdrop-blur rounded-lg px-3 py-1.5 text-sm flex items-center gap-2">
            Non-Profit
          </div>
        </div>
      </div>

      {/* University Info */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-2">
              {universities?.universityName}
            </h1>
            <div className="flex items-center text-muted-foreground">
              <MapPin className="w-4 h-4 mr-2" />
              York, England
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            {/* <Button variant="outline">Contact</Button> */}
            <Link
              href={universities?.officialWebsite || "#"}
              key={universities?.uuid}
            >
              <Button>Visit Website</Button>
            </Link>
          </div>
        </div>

        {/* Description */}
        <p className="text-muted-foreground">{descriptionString}</p>

        {/* Contact Info Collapsible */}
        <Collapsible
          open={isOpen}
          onOpenChange={setIsOpen}
          className="border rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
            <span className="font-medium text-lg">Contact Info</span>
            <ChevronDown
              className={`w-5 h-5 transition-transform duration-200 ${
                isOpen ? "transform rotate-180" : ""
              }`}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="p-4 border-t bg-white">
            <div className="space-y-4">
              <div className="flex items-center space-x-3">
                <p className="text-muted-foreground">Phone Number: </p>
                <Phone className="w-5 h-5 text-blue-500" />
                <a
                  href={`tel:${universities?.contactInformation.phone}`}
                  className="text-blue-600 hover:underline"
                >
                  {universities?.contactInformation.phone}
                </a>
              </div>
              <div className="flex items-center space-x-3">
                <p className="text-muted-foreground">University Mail: </p>
                <Mail className="w-5 h-5 text-green-500" />
                <a
                  href={`mailto:${universities?.contactInformation.email}`}
                  className="text-blue-600 hover:underline"
                >
                  {universities?.contactInformation.email}
                </a>
              </div>
              <div className="flex items-start space-x-3">
                <p className="text-muted-foreground">University Address: </p>
                <MapPin className="w-5 h-5 text-red-500 mt-1" />
                <address className="not-italic">
                  {universities?.contactInformation.address}
                </address>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
        {/* Search Section
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input type="text" placeholder="Search Program" className="pl-10" />
          </div>
          <Button className="sm:w-24">Search</Button>
          <Button variant="outline" className="sm:w-auto">
            View All Courses
          </Button>
        </div> */}

        {/* Add the Student Costs section before the search results */}

        {/* Search Results section remains the same */}
        <div className="mt-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-medium">Major Offerings</h2>
          </div>

          <div className="border rounded-lg divide-y">
            {universities?.admissions.majorOfferings.map((result, index) => (
              <SearchResult
                key={index}
                programName={result}
                graduationRate={55}
              />
            ))}
          </div>

          {universities && <StudentCosts university={universities} />}
        </div>
      </div>
    </div>
  );
}
