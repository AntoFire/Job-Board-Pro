
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Users, TrendingUp, MessageSquare, Calendar } from "lucide-react";
import AddProfileForm from "../components/linkedin/AddProfileForm";
import ProfileKanbanBoard from "../components/linkedin/ProfileKanbanBoard";
import ProfileFilters from "../components/linkedin/ProfileFilters";

export default function LinkedInTracker() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    searchTerm: "",
    company: "all",
    location: "all",
    status: "all"
  });
  const [currentUser, setCurrentUser] = useState(null);

  // Fetch current user
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
      } catch (error) {
        console.error("Failed to fetch user:", error);
      }
    };
    fetchUser();
  }, []);

  const { data: profiles = [], isLoading } = useQuery({
    queryKey: ['linkedin-profiles'],
    queryFn: () => base44.entities.LinkedInProfile.list("-created_date"),
  });

  // Gamification update function
  const updateGamification = async (action) => {
    if (!currentUser) {
      console.warn("Cannot update gamification: currentUser is not loaded.");
      return;
    }

    // Create a mutable copy of gamification data or initialize if not present
    const currentGamification = currentUser.gamification ? JSON.parse(JSON.stringify(currentUser.gamification)) : {
      total_points: 0,
      level: 1,
      achievements: [],
      current_streak: 0,
      longest_streak: 0,
      last_activity_date: null
    };

    let totalPointsAwarded = 0; // Points accumulated from this action and triggered achievements
    let newAchievements = [...currentGamification.achievements];

    const pointsMap = {
      linkedin_added: 3,
      linkedin_connected: 10
    };

    totalPointsAwarded += pointsMap[action] || 0;

    // Check LinkedIn achievements
    // Use fetchQuery to get the latest list of profiles for accurate achievement calculation
    const allProfiles = await queryClient.fetchQuery({
      queryKey: ['linkedin-profiles'],
      queryFn: () => base44.entities.LinkedInProfile.list()
    });

    const totalProfiles = allProfiles.length;

    if (totalProfiles >= 5 && !newAchievements.includes('networking_starter')) {
      newAchievements.push('networking_starter');
      totalPointsAwarded += 15;
    }
    if (totalProfiles >= 20 && !newAchievements.includes('networking_pro')) {
      newAchievements.push('networking_pro');
      totalPointsAwarded += 40;
    }
    if (totalProfiles >= 50 && !newAchievements.includes('social_butterfly')) {
      newAchievements.push('social_butterfly');
      totalPointsAwarded += 80;
    }

    const newTotalPoints = currentGamification.total_points + totalPointsAwarded;

    const LEVELS = [0, 50, 150, 300, 500, 800, 1200];
    let newLevel = 1;
    for (let i = LEVELS.length - 1; i >= 0; i--) { // Iterate backwards to find the highest level achieved
      if (newTotalPoints >= LEVELS[i]) {
        newLevel = i + 1;
        break;
      }
    }

    // Update streak
    const today = new Date().toISOString().split('T')[0];
    const lastActivity = currentGamification.last_activity_date;
    let newStreak = currentGamification.current_streak;

    if (lastActivity !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      if (lastActivity === yesterdayStr) {
        newStreak += 1;
      } else { // Activity was not yesterday, or first activity ever
        newStreak = 1;
      }
    }

    const longestStreak = Math.max(newStreak, currentGamification.longest_streak);

    if (newStreak >= 7 && !newAchievements.includes('streak_master')) {
      newAchievements.push('streak_master');
      totalPointsAwarded += 50; // Add points for achievement
    }

    // Prepare the final updated gamification object
    const updatedGamificationState = {
      total_points: currentGamification.total_points + totalPointsAwarded, // Ensure all points are summed
      level: newLevel,
      achievements: newAchievements,
      current_streak: newStreak,
      longest_streak: longestStreak,
      last_activity_date: today
    };

    try {
      await base44.auth.updateMe({
        gamification: updatedGamificationState
      });

      // Re-fetch the user to ensure currentUser state is updated with the latest gamification data
      const updatedUser = await base44.auth.me();
      setCurrentUser(updatedUser);
      console.log("Gamification updated successfully:", updatedGamificationState);
    } catch (error) {
      console.error("Failed to update gamification:", error);
    }
  };

  const updateProfileMutation = useMutation({
    mutationFn: ({ id, status }) => base44.entities.LinkedInProfile.update(id, { status }),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['linkedin-profiles'] });
      // Trigger gamification update if a profile's status changes to 'Connected'
      if (variables.status === 'Connected') {
        updateGamification('linkedin_connected');
      }
    },
  });

  const deleteProfileMutation = useMutation({
    mutationFn: (id) => base44.entities.LinkedInProfile.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['linkedin-profiles'] });
    },
  });

  const handleProfileMove = async (profileId, newStatus) => {
    updateProfileMutation.mutate({ id: profileId, status: newStatus });
  };

  const handleProfileDelete = async (profileId) => {
    deleteProfileMutation.mutate(profileId);
  };

  const handleColumnDelete = async (status) => {
    const profilesToDelete = profiles.filter(profile => profile.status === status);
    await Promise.all(profilesToDelete.map(profile => base44.entities.LinkedInProfile.delete(profile.id)));
    queryClient.invalidateQueries({ queryKey: ['linkedin-profiles'] });
  };

  const handleProfileAdded = async () => {
    queryClient.invalidateQueries({ queryKey: ['linkedin-profiles'] });
    // Update gamification
    await updateGamification('linkedin_added');
  };

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
  };

  const filteredProfiles = profiles.filter(profile => {
    if (filters.searchTerm) {
      const searchLower = filters.searchTerm.toLowerCase();
      const matchesName = profile.name?.toLowerCase().includes(searchLower);
      const matchesTitle = profile.title?.toLowerCase().includes(searchLower);
      const matchesCompany = profile.company?.toLowerCase().includes(searchLower);
      if (!matchesName && !matchesTitle && !matchesCompany) return false;
    }

    if (filters.company !== "all" && profile.company !== filters.company) {
      return false;
    }

    if (filters.location !== "all" && profile.location !== filters.location) {
      return false;
    }

    if (filters.status !== "all" && profile.status !== filters.status) {
      return false;
    }

    return true;
  });

  const stats = {
    total: filteredProfiles.length,
    connected: filteredProfiles.filter(p => p.status === "Connected").length,
    messaged: filteredProfiles.filter(p => p.status === "Messaged" || p.status === "Follow-up").length,
    meetings: filteredProfiles.filter(p => p.status === "Meeting Scheduled").length
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">LinkedIn Profile Tracker</h1>
              <p className="text-gray-600">Manage your professional network</p>
            </div>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Profiles</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{stats.total}</p>
              </div>
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Connected</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{stats.connected}</p>
              </div>
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Messaged</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{stats.messaged}</p>
              </div>
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Meetings</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{stats.meetings}</p>
              </div>
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <Calendar className="w-5 h-5 text-orange-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Add Profile Form */}
        <AddProfileForm onProfileAdded={handleProfileAdded} />

        {/* Kanban Board */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Connection Pipeline</h2>

          {/* Filters */}
          <div className="mb-6">
            <ProfileFilters profiles={profiles} onFilterChange={handleFilterChange} />
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : filteredProfiles.length === 0 ? (
            <div className="text-center py-20">
              <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">
                {profiles.length === 0 ? "No profiles yet" : "No profiles match your filters"}
              </p>
              <p className="text-gray-400 text-sm mt-2">
                {profiles.length === 0
                  ? "Add your first LinkedIn profile above to get started"
                  : "Try adjusting your filters to see more results"
                }
              </p>
            </div>
          ) : (
            <ProfileKanbanBoard
              profiles={filteredProfiles}
              onProfileMove={handleProfileMove}
              onProfileDelete={handleProfileDelete}
              onColumnDelete={handleColumnDelete}
            />
          )}
        </div>
      </div>
    </div>
  );
}
