
import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  Users, Briefcase, TrendingUp, Activity, Calendar, MapPin, Building2,
  Search, ChevronRight, X, Mail, Filter, GraduationCap, Globe, ExternalLink
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from "recharts";
import AdminStudentDetail from "@/components/admin/AdminStudentDetail";

export default function AdminDashboard() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showFullProfile, setShowFullProfile] = useState(false);

  // Check if current user is admin
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const user = await base44.auth.me();
        console.log("AdminDashboard Auth Check:", user);
        setCurrentUser(user);

        if (user.role !== 'admin') {
          console.warn("User is not admin, redirecting...", user.role);
          // window.location.href = '/'; // DISABLED FOR MOCK MODE
        }
      } catch (error) {
        console.error("Auth check failed:", error);
        window.location.href = '/';
      } finally {
        setIsCheckingAuth(false);
      }
    };

    checkAuth();
  }, []);

  const { data: allJobs = [], isLoading: jobsLoading } = useQuery({
    queryKey: ['admin-jobs'],
    queryFn: () => base44.entities.JobApplication.listAll("-created_date"),
    enabled: currentUser?.role === 'admin',
  });

  const { data: allProfiles = [], isLoading: profilesLoading } = useQuery({
    queryKey: ['admin-profiles'],
    queryFn: () => base44.entities.LinkedInProfile.listAll("-created_date"),
    enabled: currentUser?.role === 'admin',
  });

  const { data: allUsers = [], isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => base44.entities.User.list(),
    enabled: currentUser?.role === 'admin',
  });

  // Demo Data Constants
  const DEMO_USERS = [
    { email: 'alice.student@example.com', full_name: 'Alice Wonder', role: 'user', skills: ['React', 'UX Design'], preferred_industries: ['Tech'], lastActive: new Date().toISOString() },
    { email: 'bob.builder@example.com', full_name: 'Bob Builder', role: 'user', skills: ['Python', 'DevOps'], preferred_industries: ['Construction'], lastActive: new Date().toISOString() },
    { email: 'charlie.data@example.com', full_name: 'Charlie Data', role: 'user', skills: ['SQL', 'Data'], preferred_industries: ['Finance'], lastActive: new Date().toISOString() },
  ];
  const DEMO_JOBS = [
    { id: 'd1', created_by: 'alice.student@example.com', title: 'Frontend Dev', company: 'Google', status: 'Offer', location: 'Mountain View', created_date: new Date().toISOString() },
    { id: 'd2', created_by: 'alice.student@example.com', title: 'UX Designer', company: 'Apple', status: 'Interview', location: 'Cupertino', created_date: new Date().toISOString() },
    { id: 'd3', created_by: 'bob.builder@example.com', title: 'Backend Eng', company: 'Amazon', status: 'Rejected', location: 'Seattle', created_date: new Date().toISOString() },
    { id: 'd4', created_by: 'charlie.data@example.com', title: 'Analyst', company: 'Netflix', status: 'Applied', location: 'Los Gatos', created_date: new Date().toISOString() },
  ];

  const [demoMode, setDemoMode] = useState(false);

  // Derived Data (with Demo Injection)
  const students = useMemo(() => {
    let users = allUsers; // Show all users including admins
    let jobs = [...allJobs];
    let profiles = [...allProfiles];

    if (demoMode) {
      // Dedup: only add demo users if not already present
      const existingEmails = new Set(users.map(u => u.email));
      users = [...users, ...DEMO_USERS.filter(u => !existingEmails.has(u.email))];
      jobs = [...jobs, ...DEMO_JOBS];
    }

    return users.map(student => {
      const studentJobs = jobs.filter(j => j.uid === student.id || j.created_by === student.email);
      const studentProfiles = profiles.filter(p => p.uid === student.id || p.created_by === student.email);

      const statusCounts = studentJobs.reduce((acc, job) => {
        acc[job.status] = (acc[job.status] || 0) + 1;
        return acc;
      }, {});

      return {
        ...student,
        jobs: studentJobs,
        profiles: studentProfiles,
        stats: {
          totalApplications: studentJobs.length,
          interviews: studentJobs.filter(j => j.status === 'Interview').length,
          offers: studentJobs.filter(j => j.status === 'Offer').length,
          statusCounts
        },
        hasActivity: studentJobs.length > 0 || studentProfiles.length > 0,
        lastActive: studentJobs.length > 0 ? studentJobs[0].created_date : (student.created_date || student.lastActive)
      };
    }).sort((a, b) => {
      if (b.stats.offers !== a.stats.offers) return b.stats.offers - a.stats.offers;
      return b.stats.totalApplications - a.stats.totalApplications;
    });
  }, [allUsers, allJobs, allProfiles, demoMode]);

  const filteredStudents = students.filter(student =>
    !searchTerm ||
    student.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    student.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const stats = {
    totalStudents: students.length,
    activeStudents: students.filter(s => s.hasActivity).length,
    totalApplications: (demoMode ? [...allJobs, ...DEMO_JOBS] : allJobs).length,
    totalOffers: (demoMode ? [...allJobs, ...DEMO_JOBS] : allJobs).filter(j => j.status === 'Offer').length
  };

  const getStatusColor = (status) => {
    const colors = {
      "To Apply": "bg-gray-100 text-gray-700", // "Wishlist" UI
      "Applied": "bg-blue-100 text-blue-700",
      "Waiting": "bg-yellow-100 text-yellow-700",
      "Follow-up": "bg-orange-100 text-orange-700",
      "Interview": "bg-purple-100 text-purple-700",
      "Offer": "bg-green-100 text-green-700",
      "Rejected": "bg-red-100 text-red-700"
    };
    return colors[status] || "bg-gray-100 text-gray-700";
  };

  // Setup Chart Data for Selected Student
  const chartData = useMemo(() => {
    if (!selectedStudent) return [];
    const data = [
      { name: 'Applied', value: selectedStudent.stats.statusCounts['Applied'] || 0, color: '#3b82f6' },
      { name: 'Interview', value: selectedStudent.stats.statusCounts['Interview'] || 0, color: '#9333ea' },
      { name: 'Offer', value: selectedStudent.stats.statusCounts['Offer'] || 0, color: '#22c55e' },
      { name: 'Rejected', value: selectedStudent.stats.statusCounts['Rejected'] || 0, color: '#ef4444' },
      { name: 'Wishlist', value: selectedStudent.stats.statusCounts['To Apply'] || 0, color: '#9ca3af' },
    ].filter(d => d.value > 0);
    return data;
  }, [selectedStudent]);

  if (isCheckingAuth || jobsLoading || usersLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!currentUser || currentUser.role !== 'admin') return null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row h-screen overflow-hidden">

      {/* LEFT PANEL: Student Directory */}
      <div className={`w-full md:w-[450px] bg-white border-r border-gray-200 flex flex-col ${selectedStudent ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-gray-200 space-y-4">
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-indigo-600" />
                  Admin Dashboard
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {stats.activeStudents} active students • {stats.totalApplications} total apps
                </p>
              </div>
              <Button
                variant={demoMode ? "secondary" : "outline"}
                size="xs"
                className={`h-7 text-xs ${demoMode ? 'bg-indigo-100 text-indigo-700 border-indigo-200' : 'border-dashed'}`}
                onClick={() => setDemoMode(!demoMode)}
              >
                {demoMode ? "Hide Demo Data" : "+ Demo Data"}
              </Button>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search students..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-slate-50"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {filteredStudents.map(student => (
            <div
              key={student.email}
              onClick={() => setSelectedStudent(student)}
              className={`p-3 rounded-lg border cursor-pointer transition-all hover:bg-slate-50 group ${selectedStudent?.email === student.email ? 'border-indigo-600 bg-indigo-50 shadow-sm' : 'border-gray-100 bg-white'}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${selectedStudent?.email === student.email ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {student.full_name ? student.full_name[0].toUpperCase() : student.email[0].toUpperCase()}
                  </div>
                  <div>
                    <h3 className={`font-medium text-sm ${selectedStudent?.email === student.email ? 'text-indigo-900' : 'text-gray-900'}`}>{student.full_name || "Unknown Name"}</h3>
                    <p className="text-xs text-gray-500">{student.email}</p>
                  </div>
                </div>
                <ChevronRight className={`w-4 h-4 text-gray-300 group-hover:text-indigo-600 ${selectedStudent?.email === student.email ? 'text-indigo-600' : ''}`} />
              </div>

              <div className="mt-3 flex gap-2">
                <Badge variant="secondary" className="bg-blue-50 text-blue-700 hover:bg-blue-100">
                  {student.stats.totalApplications} Apps
                </Badge>
                {student.stats.interviews > 0 && (
                  <Badge variant="secondary" className="bg-purple-50 text-purple-700 hover:bg-purple-100">
                    {student.stats.interviews} Interviews
                  </Badge>
                )}
                {student.stats.offers > 0 && (
                  <Badge variant="secondary" className="bg-green-50 text-green-700 hover:bg-green-100">
                    {student.stats.offers} Offers
                  </Badge>
                )}
                {student.email.includes('example.com') && (
                  <Badge variant="outline" className="text-[10px] uppercase text-slate-400">Demo</Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT PANEL: Detail View */}
      <div className={`flex-1 overflow-y-auto bg-slate-50/50 p-6 ${!selectedStudent ? 'hidden md:flex items-center justify-center' : ''}`}>
        {!selectedStudent ? (
          <div className="text-center text-gray-400">
            <Users className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p className="text-lg">Select a student to view details</p>
          </div>
        ) : (
          <div className="max-w-5xl mx-auto space-y-6 w-full">
            {/* Nav back for mobile */}
            <Button variant="ghost" className="md:hidden mb-4 pl-0" onClick={() => setSelectedStudent(null)}>
              ← Back to List
            </Button>

            {/* Student Header */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                    {selectedStudent.full_name ? selectedStudent.full_name[0].toUpperCase() : selectedStudent.email[0].toUpperCase()}
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-gray-900">{selectedStudent.full_name || "Anonymous User"}</h1>
                    <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                      <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {selectedStudent.email}</span>
                      {selectedStudent.lastActive && (
                        <span className="flex items-center gap-1 text-xs bg-slate-100 px-2 py-0.5 rounded-full">
                          Last active: {format(new Date(selectedStudent.lastActive), "MMM d, yyyy")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>



                <div className="text-right">
                  <div className="text-3xl font-bold text-gray-900">{selectedStudent.stats.totalApplications}</div>
                  <div className="text-sm text-gray-500 mb-2">Total Applications</div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 text-indigo-600 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 mt-2"
                    onClick={() => setShowFullProfile(true)}
                  >
                    <Users className="w-4 h-4" />
                    View Full Profile
                  </Button>
                </div>
              </div>

              {/* Badges/Tags */}
              <div className="mt-6 flex flex-wrap gap-2">
                {selectedStudent.skills?.slice(0, 5).map(skill => (
                  <Badge key={skill} variant="outline" className="border-indigo-200 text-indigo-700 bg-indigo-50">
                    {skill}
                  </Badge>
                ))}
                {selectedStudent.preferred_industries?.map(ind => (
                  <Badge key={ind} variant="outline" className="border-slate-200 text-slate-700">
                    {ind}
                  </Badge>
                ))}
                {selectedStudent.email.includes('example.com') && (
                  <Badge className="bg-indigo-600 text-white">Demo Student</Badge>
                )}
              </div>
            </div>

            {/* OFFERS SECTION (Highlighted) */}
            {
              selectedStudent.jobs.filter(j => j.status === 'Offer').length > 0 && (
                <div className="space-y-4">
                  <h2 className="text-lg font-bold text-green-700 flex items-center gap-2">
                    <span className="text-xl">🎉</span>
                    Offers Received
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {selectedStudent.jobs.filter(j => j.status === 'Offer').map(job => (
                      <div key={job.id} className="bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl p-5 border border-green-200 shadow-sm flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between">
                            <div>
                              <h3 className="font-bold text-gray-900 text-lg">{job.title}</h3>
                              <div className="flex items-center gap-2 text-green-800 font-medium">
                                <Building2 className="w-4 h-4" />
                                {job.company}
                              </div>
                            </div>
                            <Badge className="bg-green-600 text-white hover:bg-green-700 border-none shadow-sm">
                              OFFER
                            </Badge>
                          </div>
                          <div className="mt-4 flex items-center gap-4 text-sm text-green-800/80">
                            {job.location && (
                              <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {job.location}</span>
                            )}
                            <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {format(new Date(job.created_date), "MMM d")}</span>
                          </div>
                        </div>
                        <div className="mt-4 pt-3 border-t border-green-200/60 flex justify-end">
                          {job.job_link && (
                            <a href={job.job_link} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-green-700 hover:text-green-900 flex items-center gap-1">
                              View Details <Globe className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            }

            {/* Analytics Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Status Chart */}
              <Card className="border-none shadow-sm lg:col-span-1">
                <CardHeader><CardTitle className="text-sm font-medium text-gray-500">Application Status</CardTitle></CardHeader>
                <CardContent>
                  <div className="h-[200px] w-full">
                    {chartData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <RechartsTooltip />
                          <Legend verticalAlign="bottom" height={36} />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-400 text-sm">No analytics data</div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Key Metrics */}
              <Card className="border-none shadow-sm lg:col-span-2">
                <CardHeader><CardTitle className="text-sm font-medium text-gray-500">Overview</CardTitle></CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div className="p-4 bg-purple-50 rounded-lg border border-purple-100 text-center">
                      <div className="text-2xl font-bold text-purple-700">{selectedStudent.stats.interviews}</div>
                      <div className="text-xs text-purple-600 font-medium">Interviews</div>
                    </div>
                    <div className="p-4 bg-green-50 rounded-lg border border-green-100 text-center">
                      <div className="text-2xl font-bold text-green-700">{selectedStudent.stats.offers}</div>
                      <div className="text-xs text-green-600 font-medium">Offers</div>
                    </div>
                    <div className="p-4 bg-red-50 rounded-lg border border-red-100 text-center">
                      <div className="text-2xl font-bold text-red-700">{chartData.find(d => d.name === 'Rejected')?.value || 0}</div>
                      <div className="text-xs text-red-600 font-medium">Rejections</div>
                    </div>
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-100 text-center">
                      <div className="text-2xl font-bold text-blue-700">{chartData.find(d => d.name === 'Applied')?.value || 0}</div>
                      <div className="text-xs text-blue-600 font-medium">Applied</div>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-lg border border-gray-100 text-center">
                      <div className="text-2xl font-bold text-gray-700">{chartData.find(d => d.name === 'Wishlist')?.value || 0}</div>
                      <div className="text-xs text-gray-600 font-medium">Wishlist</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              {/* Applications List (Mini Kanban) */}
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Briefcase className="w-5 h-5" />
                  Application History ({selectedStudent.jobs.length})
                </h2>

                {!selectedStudent.jobs.length ? (
                  <div className="p-8 text-center text-gray-500 bg-white rounded-xl border border-gray-200">
                    No applications found.
                  </div>
                ) : (
                  <div className="flex gap-4 overflow-x-auto pb-4 pt-2 snap-x">
                    {["To Apply", "Applied", "Interview", "Offer", "Rejected"].map(status => {
                      const statusJobs = selectedStudent.jobs.filter(j => j.status === status);
                      if (statusJobs.length === 0) return null;

                      return (
                        <div key={status} className="min-w-[280px] w-[280px] flex-shrink-0 flex flex-col gap-3 snap-start">
                          <div className="flex items-center justify-between px-1">
                            <h4 className="font-semibold text-gray-700 text-sm flex items-center gap-2">
                              <div className={`w-2 h-2 rounded-full ${status === 'Offer' ? 'bg-green-500' : status === 'Rejected' ? 'bg-red-500' : status === 'Interview' ? 'bg-purple-500' : 'bg-blue-500'}`} />
                              {status === "To Apply" ? "Wishlist" : status}
                              <span className="text-gray-400 font-normal ml-1">({statusJobs.length})</span>
                            </h4>
                          </div>

                          <div className="flex flex-col gap-2">
                            {statusJobs.map(job => (
                              <div key={job.id} className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow group relative">
                                <div className="flex justify-between items-start gap-2">
                                  <h5 className="font-semibold text-gray-900 text-sm line-clamp-1">{job.title}</h5>
                                  {job.job_link && (
                                    <a href={job.job_link} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-indigo-600">
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                                <div className="text-xs text-gray-500 font-medium mt-1">{job.company}</div>
                                <div className="flex items-center gap-2 mt-2 text-[10px] text-gray-400">
                                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {job.location || "Remote"}</span>
                                  <span className="flex items-center gap-1 ml-auto"><Calendar className="w-3 h-3" /> {format(new Date(job.created_date), "MMM d")}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* LinkedIn Profiles List */}
              {selectedStudent.profiles.length > 0 && (
                <div className="space-y-4">
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    Tracked Recruiters ({selectedStudent.profiles.length})
                  </h2>
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {selectedStudent.profiles.map(p => (
                        <div key={p.id} className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 bg-slate-50">
                          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold shrink-0">
                            {p.name?.[0].toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{p.name}</p>
                            <p className="text-xs text-gray-500 truncate">{p.company} • {p.status}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            )
          }
          </div>
        )}
      </div>

      {/* Full Profile Overlay */}
      {showFullProfile && selectedStudent && (
        <AdminStudentDetail
          student={selectedStudent}
          onClose={() => setShowFullProfile(false)}
        />
      )}
    </div>
  );
}
