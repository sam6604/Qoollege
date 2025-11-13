"use client";

import { useState } from "react";
import { motion } from "motion/react";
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
  Shield,
  TrendingUp,
  Lightbulb,
  Award,
  BarChart3,
  Brain,
  Rocket,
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

// Sample recommendation data for preview - V2 Lite Classifications
const SAMPLE_RECOMMENDATIONS = [
  {
    id: "sample-1",
    name: "Stanford University",
    location: "Stanford, CA",
    type: "Private",
    size: "Medium",
    matchScore: 95,
    category: "REACH",
    description: "Elite institution with exceptional programs aligned to your profile",
    acceptanceRate: "3.7%",
    classificationTier: "< 10%",
    aiInsight: "Your strong STEM profile and leadership experiences make you competitive",
  },
  {
    id: "sample-2",
    name: "University of Michigan",
    location: "Ann Arbor, MI",
    type: "Public",
    size: "Large",
    matchScore: 91,
    category: "REACH",
    description: "Top-ranked public research university with diverse academic programs",
    acceptanceRate: "18%",
    classificationTier: "10-25%",
    aiInsight: "Strong match for your academic interests and campus culture preferences",
  },
  {
    id: "sample-3", 
    name: "University of California, San Diego",
    location: "San Diego, CA",
    type: "Public",
    size: "Large",
    matchScore: 88,
    category: "TARGET",
    description: "Excellent research opportunities and strong programs in your field",
    acceptanceRate: "34%",
    classificationTier: "25-50%",
    aiInsight: "Your GPA and test scores align well with admitted student profiles",
  },
  {
    id: "sample-4",
    name: "University of Illinois Urbana-Champaign",
    location: "Champaign, IL",
    type: "Public",
    size: "Large",
    matchScore: 85,
    category: "TARGET",
    description: "Renowned engineering and liberal arts programs with vibrant campus",
    acceptanceRate: "45%",
    classificationTier: "25-50%",
    aiInsight: "Great balance of academic rigor and accessible admission standards",
  },
  {
    id: "sample-5",
    name: "Penn State University",
    location: "University Park, PA",
    type: "Public",
    size: "Large",
    matchScore: 82,
    category: "SAFE",
    description: "Strong regional programs with excellent career placement rates",
    acceptanceRate: "55%",
    classificationTier: "50-75%",
    aiInsight: "Your credentials exceed typical admitted student profiles",
  },
  {
    id: "sample-6",
    name: "Arizona State University",
    location: "Tempe, AZ", 
    type: "Public",
    size: "Very Large",
    matchScore: 79,
    category: "SAFE",
    description: "Innovative programs with diverse student body and strong support services",
    acceptanceRate: "88%",
    classificationTier: "> 75%",
    aiInsight: "High likelihood of admission with your academic profile",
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
    title: "AI analyzes your complete profile",
    description: "Advanced algorithms evaluate your academics, preferences, and goals across 7+ data categories",
    icon: Brain,
    color: "from-blue-500 to-blue-600",
  },
  {
    step: 2,
    title: "Smart classification algorithm",
    description: "We classify 1000+ colleges as Safe, Target, or Reach based on acceptance rates and your fit score",
    icon: BarChart3,
    color: "from-primary to-primary/80",
  },
  {
    step: 3,
    title: "Balanced 2-2-2 recommendations",
    description: "Get 2 Safe, 2 Target, and 2 Reach schools with personalized AI insights for each",
    icon: Target,
    color: "from-amber-500 to-amber-600",
  },
];

// Classification categories for visual showcase
const CLASSIFICATION_CATEGORIES = [
  {
    name: "SAFE",
    description: "Schools where you're likely to be admitted",
    acceptanceRange: "> 50%",
    icon: Shield,
    color: "from-emerald-500 to-green-600",
    textColor: "text-emerald-600 dark:text-emerald-400",
    bgColor: "bg-emerald-50 dark:bg-emerald-950/30",
    borderColor: "border-emerald-200 dark:border-emerald-800",
    count: 2,
  },
  {
    name: "TARGET",
    description: "Schools that match your profile well",
    acceptanceRange: "25-50%",
    icon: Target,
    color: "from-blue-500 to-blue-600",
    textColor: "text-blue-600 dark:text-blue-400",
    bgColor: "bg-blue-50 dark:bg-blue-950/30",
    borderColor: "border-blue-200 dark:border-blue-800",
    count: 2,
  },
  {
    name: "REACH",
    description: "Highly selective schools worth pursuing",
    acceptanceRange: "< 25%",
    icon: Rocket,
    color: "from-amber-500 to-orange-600",
    textColor: "text-amber-600 dark:text-amber-400",
    bgColor: "bg-amber-50 dark:bg-amber-950/30",
    borderColor: "border-amber-200 dark:border-amber-800",
    count: 2,
  },
];

// AI enrichment features
const AI_ENRICHMENT_FEATURES = [
  {
    icon: Award,
    title: "Personalized Match Reasons",
    description: "Understand exactly why each college fits your unique profile",
    color: "from-emerald-500 to-emerald-600",
  },
  {
    icon: BarChart3,
    title: "Competitive Context",
    description: "Know where you stand compared to admitted student profiles",
    color: "from-blue-500 to-blue-600",
  },
  {
    icon: Lightbulb,
    title: "Application Strategies",
    description: "Get specific suggestions to strengthen your application",
    color: "from-amber-500 to-amber-600",
  },
  {
    icon: Sparkles,
    title: "Fit Highlights",
    description: "Discover unique aspects that make each school right for you",
    color: "from-pink-500 to-pink-600",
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
      <div className="container mx-auto px-4 sm:px-6 space-y-16 py-8">
        {/* Hero Section - Enhanced */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="relative text-center space-y-6 overflow-hidden"
        >
          {/* Decorative Background Elements */}
          <div className="absolute inset-0 -z-10">
            <div className="absolute top-0 left-1/4 w-72 h-72 bg-primary/5 rounded-full blur-3xl" />
            <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
          </div>

          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="flex items-center justify-center mb-6"
          >
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 rounded-3xl blur-xl" />
              <div className="relative p-6 bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl border border-primary/20 backdrop-blur-sm">
                <GraduationCap className="h-12 w-12 text-primary" />
              </div>
            </div>
          </motion.div>

          <div className="space-y-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              <Badge variant="outline" className="mb-4 px-4 py-1.5 text-sm font-medium">
                <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                AI-Powered College Matching
              </Badge>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="text-4xl sm:text-5xl lg:text-6xl font-bold bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent leading-tight"
            >
              Your Ideal College Match,
              <br />
              <span className="text-foreground">Scientifically Matched</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.5 }}
              className="text-lg sm:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed"
            >
              Get 6 personalized recommendations balanced across <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Safe</span>, <span className="text-blue-600 dark:text-blue-400 font-semibold">Target</span>, and <span className="text-amber-600 dark:text-amber-400 font-semibold">Reach</span> schools—powered by advanced AI that understands your unique profile.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="flex flex-wrap items-center justify-center gap-8 pt-4"
          >
            {[
              { label: "2 Safe Schools", icon: Shield, color: "text-emerald-600 dark:text-emerald-400" },
              { label: "2 Target Schools", icon: Target, color: "text-blue-600 dark:text-blue-400" },
              { label: "2 Reach Schools", icon: Rocket, color: "text-amber-600 dark:text-amber-400" },
            ].map((item, index) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.7 + index * 0.1 }}
                className="flex items-center gap-2"
              >
                <item.icon className={`h-5 w-5 ${item.color}`} />
                <span className="text-sm font-medium text-foreground">{item.label}</span>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>

        {/* Safe/Target/Reach Classification Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.8 }}
          className="space-y-8"
        >
          <div className="text-center space-y-4">
            <Badge variant="outline" className="px-3 py-1 text-xs font-medium">
              <TrendingUp className="h-3 w-3 mr-1.5" />
              Smart Classification System
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
              Balanced Recommendations for Success
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Our 2-2-2 approach ensures you have the right mix of schools to maximize your admissions success
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CLASSIFICATION_CATEGORIES.map((category, index) => (
              <motion.div
                key={category.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.9 + index * 0.1 }}
                whileHover={{ y: -8, scale: 1.02 }}
                className="group"
              >
                <Card className={`h-full border-2 ${category.borderColor} ${category.bgColor} transition-all duration-300 hover:shadow-2xl relative overflow-hidden`}>
                  {/* Decorative gradient overlay */}
                  <div className={`absolute inset-0 bg-gradient-to-br ${category.color} opacity-0 group-hover:opacity-5 transition-opacity duration-300`} />
                  
                  <CardHeader className="relative">
                    <div className="flex items-center justify-between mb-3">
                      <div className={`p-3 bg-gradient-to-br ${category.color} rounded-xl shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                        <category.icon className="h-6 w-6 text-white" />
                      </div>
                      <Badge className={`${category.textColor} border-current bg-transparent font-semibold px-3 py-1`}>
                        {category.count} Schools
                      </Badge>
                    </div>
                    <CardTitle className={`text-2xl font-bold ${category.textColor}`}>
                      {category.name}
                    </CardTitle>
                    <CardDescription className={`text-sm ${category.textColor} opacity-80 font-medium`}>
                      {category.acceptanceRange} Acceptance Rate
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="relative">
                    <p className="text-sm text-foreground leading-relaxed">
                      {category.description}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

        </motion.div>

        {/* AI Enrichment Features */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 1.6 }}
          className="space-y-8"
        >
          <div className="text-center space-y-4">
            <Badge variant="outline" className="px-3 py-1 text-xs font-medium">
              <Brain className="h-3 w-3 mr-1.5" />
              AI-Powered Insights
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
              Deep Insights for Every School
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Beyond just recommendations—get personalized AI analysis to help you make informed decisions
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {AI_ENRICHMENT_FEATURES.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 1.7 + index * 0.1 }}
                whileHover={{ y: -6, scale: 1.03 }}
                className="group"
              >
                <Card className="h-full border border-border hover:border-primary/30 transition-all duration-300 hover:shadow-xl bg-card/50 backdrop-blur-sm">
                  <CardContent className="pt-6 text-center space-y-4">
                    <div className={`w-14 h-14 bg-gradient-to-br ${feature.color} rounded-2xl flex items-center justify-center mx-auto shadow-lg group-hover:scale-110 group-hover:rotate-6 transition-all duration-300`}>
                      <feature.icon className="h-7 w-7 text-white" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold text-base text-foreground">
                        {feature.title}
                      </h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Data Analysis Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 2.0 }}
          className="space-y-8"
        >
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
              Comprehensive Profile Analysis
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              We evaluate every aspect of your profile to find the right matches
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {DATA_CATEGORIES.map((category, index) => (
              <motion.div
                key={category.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 2.1 + index * 0.08 }}
                whileHover={{ y: -4, scale: 1.02 }}
                className="group"
              >
                <Card className="h-full border border-border hover:border-primary/30 transition-all duration-300 hover:shadow-lg bg-card">
                  <CardHeader className="text-center pb-3">
                    <div className={`w-12 h-12 bg-gradient-to-br ${category.color} rounded-xl flex items-center justify-center mx-auto mb-3 shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300`}>
                      <category.icon className="h-6 w-6 text-white" />
                    </div>
                    <CardTitle className="text-lg font-semibold text-foreground">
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
          transition={{ duration: 0.6, delay: 2.4 }}
          className="space-y-8 relative"
        >
          <div className="text-center space-y-4">
            <Badge variant="outline" className="px-3 py-1 text-xs font-medium">
              <Zap className="h-3 w-3 mr-1.5" />
              Simple 3-Step Process
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
              How Our AI Engine Works
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              From profile analysis to personalized recommendations in minutes
            </p>
          </div>

          <div className="relative">
            {/* Connection lines for desktop */}
            <div className="hidden md:block absolute top-24 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
              {HOW_IT_WORKS_STEPS.map((step, index) => (
                <motion.div
                  key={step.step}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 2.5 + index * 0.15 }}
                  className="relative"
                >
                  <Card className="h-full border-2 border-border hover:border-primary/30 transition-all duration-300 hover:shadow-xl bg-card">
                    <CardContent className="pt-6 text-center space-y-4">
                      <div className="relative inline-block">
                        {/* Step number badge */}
                        <motion.div
                          initial={{ scale: 0, rotate: -180 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ duration: 0.5, delay: 2.6 + index * 0.15 }}
                          className="absolute -top-3 -right-3 w-10 h-10 bg-gradient-to-br from-primary to-primary/80 rounded-full flex items-center justify-center text-primary-foreground text-lg font-bold shadow-lg z-10"
                        >
                          {step.step}
                        </motion.div>
                        
                        {/* Icon container */}
                        <motion.div
                          whileHover={{ scale: 1.1, rotate: 5 }}
                          transition={{ duration: 0.3 }}
                          className={`w-20 h-20 bg-gradient-to-br ${step.color} rounded-2xl flex items-center justify-center mx-auto shadow-xl`}
                        >
                          <step.icon className="h-10 w-10 text-white" />
                        </motion.div>
                      </div>
                      
                      <div className="space-y-3 pt-2">
                        <h3 className="text-xl font-bold text-foreground">
                          {step.title}
                        </h3>
                        <p className="text-muted-foreground text-sm leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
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

        {/* Value Proposition - Enhanced */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 2.8 }}
          className="relative overflow-hidden"
        >
          {/* Background gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-primary/5 rounded-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(59,130,246,0.08),rgba(255,255,255,0))]" />
          
          <Card className="relative border-2 border-primary/20 shadow-2xl bg-card/50 backdrop-blur-sm">
            <CardContent className="p-8 sm:p-12 space-y-8">
              <div className="text-center space-y-4">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.5, delay: 2.9 }}
                >
                  <Badge variant="outline" className="px-4 py-1.5 text-sm font-semibold border-primary/30 bg-primary/5">
                    <Star className="h-4 w-4 mr-1.5 text-primary fill-primary" />
                    Why Students Choose Us
                  </Badge>
                </motion.div>
                <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
                  Stop Guessing, Start Matching
                </h2>
                <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                  Join thousands of students who discovered their ideal college fit with our intelligent recommendation system
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  { 
                    icon: Shield, 
                    title: "Balanced Strategy", 
                    desc: "2-2-2 approach ensures you have safe backups and reach for the stars",
                    color: "from-emerald-500 to-emerald-600"
                  },
                  { 
                    icon: Brain, 
                    title: "AI-Powered Analysis", 
                    desc: "Advanced algorithms evaluate 1000+ colleges across 7+ data categories",
                    color: "from-blue-500 to-blue-600"
                  },
                  { 
                    icon: Sparkles, 
                    title: "Personalized Insights", 
                    desc: "Get specific reasons, strategies, and fit analysis for each school",
                    color: "from-pink-500 to-pink-600"
                  },
                  { 
                    icon: Zap, 
                    title: "Instant Results", 
                    desc: "Skip weeks of research—get your matches in minutes",
                    color: "from-amber-500 to-amber-600"
                  },
                ].map((feature, index) => (
                  <motion.div
                    key={feature.title}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 3.0 + index * 0.1 }}
                    whileHover={{ y: -4 }}
                    className="text-center space-y-3"
                  >
                    <div className={`w-16 h-16 bg-gradient-to-br ${feature.color} rounded-2xl flex items-center justify-center mx-auto shadow-lg hover:shadow-xl transition-shadow duration-300`}>
                      <feature.icon className="h-8 w-8 text-white" />
                    </div>
                    <h3 className="font-bold text-foreground">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{feature.desc}</p>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Call to Action - Enhanced */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 3.4 }}
          className="relative"
        >
          <div className="relative overflow-hidden rounded-3xl">
            {/* Animated gradient background */}
            <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary/80 opacity-10 animate-pulse" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_70%,rgba(59,130,246,0.12),transparent_50%)]" />
            
            <div className="relative p-12 sm:p-16 text-center space-y-8">
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5, delay: 3.5 }}
                className="flex justify-center"
              >
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary/80 rounded-full blur-2xl opacity-30" />
                  <div className="relative w-20 h-20 bg-gradient-to-br from-primary to-primary/80 rounded-full flex items-center justify-center shadow-2xl">
                    <Rocket className="h-10 w-10 text-white" />
                  </div>
                </div>
              </motion.div>

              <div className="space-y-4">
                <motion.h2
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 3.6 }}
                  className="text-4xl sm:text-5xl font-bold text-foreground leading-tight"
                >
                  Ready to Discover Your
                  <br />
                  <span className="bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
                    Ideal College Matches?
                  </span>
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 3.7 }}
                  className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto"
                >
                  Get your personalized 2-2-2 balanced recommendations with AI-powered insights in minutes
                </motion.p>
              </div>
              
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 3.8 }}
                className="flex flex-col sm:flex-row items-center justify-center gap-4"
              >
                <Button
                  onClick={handleUpgradeClick}
                  size="lg"
                  className="group relative bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary text-primary-foreground font-bold px-10 py-6 rounded-2xl shadow-2xl hover:shadow-3xl transition-all duration-300 hover:scale-105 flex items-center gap-3 text-lg overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-1000" />
                  <Crown className="h-6 w-6 relative z-10" />
                  <span className="relative z-10">Unlock My Recommendations</span>
                  <ArrowRight className="h-5 w-5 relative z-10 group-hover:translate-x-1 transition-transform" />
                </Button>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 3.9 }}
                className="flex flex-wrap items-center justify-center gap-6 pt-4 text-sm text-muted-foreground"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Instant Access</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>AI-Powered</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Personalized Results</span>
                </div>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Floating Upgrade Button - Enhanced */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, delay: 4.0 }}
        className="fixed bottom-6 right-6 z-50"
      >
        <Button
          onClick={handleUpgradeClick}
          className="group relative bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary text-primary-foreground font-bold px-6 py-3 rounded-full shadow-2xl hover:shadow-3xl transition-all duration-300 hover:scale-110 flex items-center gap-2 overflow-hidden"
          size="lg"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-1000" />
          <Crown className="h-5 w-5 relative z-10 group-hover:rotate-12 transition-transform" />
          <span className="hidden sm:inline relative z-10">Upgrade Now</span>
          <span className="sm:hidden relative z-10">Upgrade</span>
          <ArrowRight className="h-4 w-4 relative z-10 group-hover:translate-x-1 transition-transform" />
        </Button>
      </motion.div>

      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
        onSuccess={handleUpgradeSuccess}
      />
    </>
  );
}
