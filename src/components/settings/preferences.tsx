"use client";

import type React from "react";
import { useState, useEffect } from "react";
import { Search, X, Plus } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchWithAuth } from "@/lib/api";

interface Tag {
    id: string;
    name: string;
    selected: boolean;
}

export default function PreferencesContent() {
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
    
    return (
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
    </>);
};
