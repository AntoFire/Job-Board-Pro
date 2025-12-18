import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "./utils";
import { Briefcase, Users, Activity, User, Key } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function Layout({ children, currentPageName }) {
  const [currentUser, setCurrentUser] = useState(null);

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

  const pages = [
    { name: "Dashboard", icon: Briefcase, label: "Job Applications", showForRole: null },
    { name: "LinkedInTracker", icon: Users, label: "LinkedIn Profiles", showForRole: null },
    { name: "MyProfile", icon: User, label: "My Profile", showForRole: null },
    { name: "MyApiKey", icon: Key, label: "Ma clé API", showForRole: null },
    { name: "AdminDashboard", icon: Activity, label: "Admin Dashboard", showForRole: "admin" }
  ];

  const visiblePages = pages.filter(page => {
    if (!page.showForRole) return true;
    return currentUser?.role === page.showForRole;
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex space-x-8">
              {visiblePages.map((page) => {
                const Icon = page.icon;
                const isActive = currentPageName === page.name;
                return (
                  <Link
                    key={page.name}
                    to={createPageUrl(page.name)}
                    className={`inline-flex items-center gap-2 px-1 pt-1 border-b-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "border-indigo-500 text-gray-900"
                        : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {page.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}