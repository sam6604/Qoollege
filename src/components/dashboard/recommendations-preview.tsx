"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UpgradePopup } from "@/components/ui/upgrade-popup";
import {
  BookOpen,
  MapPin,
  Users,
  Trophy,
  Target,
  Zap,
  Crown,
  Sparkles,
  GraduationCap,
  Star,
  ArrowRight,
  CheckCircle,
} from "lucide-react";

interface RecommendationsPreviewProps {
  user: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email: string;
    isPaid: boolean;
  };
  isLinked?: boolean;
}

// Sample recommendation data for preview
const SAMPLE_RECOMMENDATIONS = [
  {
    id: "sample-1",
    name: "Stanford University",
    location: "Stanford, CA",
    type: "Private",
    size: "Medium",
    matchScore: 95,
    category: "reach",
    description: "Top-tier research university with strong programs in your areas of interest",
    acceptanceRate: "4%",
    tuition: "$61,731",
    satRange: "1470-1570",
  },
  {
    id: "sample-2", 
    name: "University of California, Berkeley",
    location: "Berkeley, CA",
    type: "Public",
    size: "Large",
    matchScore: 88,
    category: "target",
    description: "Excellent public university with diverse academic programs and vibrant campus life",
    acceptanceRate: "17%",
    tuition: "$14,226",
    satRange: "1310-1530",
  },
  {
    id: "sample-3",
    name: "University of Washington",
    location: "Seattle, WA", 
    type: "Public",
    size: "Large",
    matchScore: 82,
    category: "safety",
    description: "Strong regional university with good programs in your field and reasonable admissions",
    acceptanceRate: "53%",
    tuition: "$12,076",
    satRange: "1200-1450",
  },
];

const DATA_CATEGORIES = [
  {
    icon: BookOpen,
    title: "Educational Background",
    description: "GPA, SAT/ACT scores, course rigor, academic achievements",
    color: "from-blue-500 to-blue-600",
  },
  {
    icon: Target,
    title: "Academic Interests", 
    description: "Majors, programs, career goals from your profile themes",
    color: "from-purple-500 to-purple-600",
  },
  {
    icon: MapPin,
    title: "Geography",
    description: "State preferences, campus setting (urban/suburban/rural)",
    color: "from-green-500 to-green-600",
  },
  {
    icon: Users,
    title: "Campus Culture",
    description: "School size, campus setting, type (public/private)",
    color: "from-orange-500 to-orange-600",
  },
  {
    icon: Trophy,
    title: "Athletics",
    description: "Collegiate sports, divisions, gender-specific programs",
    color: "from-red-500 to-red-600",
  },
  {
    icon: Sparkles,
    title: "Extracurriculars",
    description: "Activities, clubs, interests, and personal preferences",
    color: "from-pink-500 to-pink-600",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: 1,
    title: "We analyze your complete profile",
    description: "Our AI examines your academic background, interests, preferences, and goals",
    icon: BookOpen,
  },
  {
    step: 2,
    title: "Our AI matches you with 1000+ colleges",
    description: "Advanced algorithms compare your profile against our comprehensive college database",
    icon: Zap,
  },
  {
    step: 3,
    title: "You get personalized safety, target, and reach schools",
    description: "Receive categorized recommendations tailored specifically to your profile",
    icon: Target,
  },
];

export function RecommendationsPreview({ user, isLinked = false }: RecommendationsPreviewProps) {
  const [isUpgradePopupOpen, setIsUpgradePopupOpen] = useState(false);

  const handleUpgradeClick = () => {
    setIsUpgradePopupOpen(true);
  };

  const handleUpgradeSuccess = () => {
    // Refresh the page to show the real recommendations
    window.location.reload();
  };

  return (
    <>
      <div className="container mx-auto px-6 space-y-12">
        {/* Header Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center space-y-4"
        >
          <div className="flex items-center justify-center mb-4">
            <div className="p-4 bg-gradient-to-br from-primary/20 to-primary/10 rounded-2xl">
              <GraduationCap className="h-8 w-8 text-primary" />
            </div>
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
            How We Find Your Perfect College Match
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Our AI-powered recommendation engine analyzes your unique profile to find colleges that match your academic goals, preferences, and aspirations.
          </p>
        </motion.div>

        {/* Data Showcase Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="space-y-6"
        >
          <h2 className="text-2xl font-semibold text-center">
            What Data We Analyze
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {DATA_CATEGORIES.map((category, index) => (
              <motion.div
                key={category.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.3 + index * 0.1 }}
                whileHover={{ y: -4, scale: 1.02 }}
                className="group"
              >
                <Card className="h-full border-2 hover:border-primary/30 transition-all duration-300 hover:shadow-lg">
                  <CardHeader className="text-center pb-3">
                    <div className={`w-12 h-12 bg-gradient-to-br ${category.color} rounded-xl flex items-center justify-center mx-auto mb-3 shadow-lg group-hover:shadow-xl transition-shadow`}>
                      <category.icon className="h-6 w-6 text-white" />
                    </div>
                    <CardTitle className="text-lg font-semibold">
                      {category.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-center">
                    <CardDescription className="text-sm leading-relaxed">
                      {category.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* How It Works Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="space-y-8"
        >
          <h2 className="text-2xl font-semibold text-center">
            How It Works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {HOW_IT_WORKS_STEPS.map((step, index) => (
              <motion.div
                key={step.step}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.5 + index * 0.1 }}
                className="text-center space-y-4"
              >
                <div className="relative">
                  <div className="w-16 h-16 bg-gradient-to-br from-primary/20 to-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <step.icon className="h-8 w-8 text-primary" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-bold">
                    {step.step}
                  </div>
                </div>
                <h3 className="text-lg font-semibold">
                  {step.title}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {step.description}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Sample Results Teaser - Commented out for now */}
        {/* 
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="space-y-6"
        >
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-semibold">
              Your Personalized Recommendations
            </h2>
            <p className="text-muted-foreground">
              Here's a preview of what you'll receive after upgrading
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {SAMPLE_RECOMMENDATIONS.map((college, index) => (
              <motion.div
                key={college.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.7 + index * 0.1 }}
                className="relative group"
              >
                <Card className="h-full border-2 hover:border-primary/30 transition-all duration-300 hover:shadow-lg">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <CardTitle className="text-lg font-semibold mb-1">
                          {college.name}
                        </CardTitle>
                        <CardDescription className="flex items-center gap-1 text-sm">
                          <MapPin className="h-3 w-3" />
                          {college.location}
                        </CardDescription>
                      </div>
                      <Badge 
                        variant={college.category === 'reach' ? 'destructive' : college.category === 'target' ? 'default' : 'secondary'}
                        className="text-xs"
                      >
                        {college.category}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 text-yellow-500 fill-current" />
                        <span className="text-sm font-medium">{college.matchScore}% match</span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      {college.description}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="font-medium">Acceptance:</span> {college.acceptanceRate}
                      </div>
                      <div>
                        <span className="font-medium">Tuition:</span> {college.tuition}
                      </div>
                      <div>
                        <span className="font-medium">SAT Range:</span> {college.satRange}
                      </div>
                      <div>
                        <span className="font-medium">Type:</span> {college.type}
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <div className="absolute inset-0 bg-white/80 backdrop-blur-sm rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <div className="text-center space-y-2">
                    <Crown className="h-8 w-8 text-primary mx-auto" />
                    <p className="text-sm font-medium text-primary">
                      Upgrade to unlock
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
        */}

        {/* Value Proposition */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="bg-gradient-to-br from-primary/5 to-primary/10 rounded-2xl p-8 text-center space-y-6"
        >
          <h2 className="text-2xl font-semibold">
            Why Choose Our AI Recommendations?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Target, title: "Personalized", desc: "Tailored specifically to YOUR unique profile" },
              { icon: Zap, title: "AI-Powered", desc: "Advanced matching algorithm analyzes 1000+ colleges" },
              { icon: CheckCircle, title: "Comprehensive", desc: "Considers 7+ factors including academics, location, athletics" },
              { icon: Star, title: "Time-Saving", desc: "Skip hours of research - get your matches instantly" },
            ].map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.7 + index * 0.1 }}
                className="text-center space-y-3"
              >
                <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center mx-auto">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-semibold">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Call to Action */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.8 }}
          className="text-center space-y-6"
        >
          <div className="space-y-4">
            <h2 className="text-3xl font-bold">
              Ready to Find Your Perfect College Match?
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Join thousands of students who have discovered their ideal colleges with our AI-powered recommendation engine.
            </p>
          </div>
          
          <Button
            onClick={handleUpgradeClick}
            size="lg"
            className="bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary text-primary-foreground font-semibold px-8 py-4 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 flex items-center gap-2 mx-auto"
          >
            <Crown className="h-5 w-5" />
            Unlock My Recommendations
            <ArrowRight className="h-4 w-4" />
          </Button>
        </motion.div>
      </div>

      {/* Floating Upgrade Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={handleUpgradeClick}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 py-3 rounded-full shadow-2xl hover:shadow-3xl transition-all duration-300 hover:scale-105 flex items-center gap-2"
          size="lg"
        >
          <Crown className="h-5 w-5" />
          <span className="hidden sm:inline">Upgrade to Premium</span>
          <span className="sm:hidden">Upgrade</span>
        </Button>
      </div>

      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
        onSuccess={handleUpgradeSuccess}
      />
    </>
  );
}
