import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './Pages/dashboard';
import AdminDashboard from './Pages/AdminDashboard';
import LinkedinTracker from './Pages/LinkedinTracker';
import MyProfile from './Pages/Myprofile';
import ExtensionJobHandler from './Pages/ExtensionJobHandler';
import Login from './Pages/Login';
import { Toaster } from "@/components/ui/toaster";

import MainLayout from './components/layout/MainLayout';

export default function App() {
    return (
        <BrowserRouter>
            <div className="min-h-screen bg-slate-50">
                <Routes>
                    {/* Routes wrapped with Main Sidebar Layout */}
                    <Route element={<MainLayout />}>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/admin" element={<AdminDashboard />} />
                        <Route path="/linkedin-tracker" element={<LinkedinTracker />} />
                        <Route path="/profile" element={<MyProfile />} />
                    </Route>

                    {/* Standalone Routes */}
                    <Route path="/extension-job" element={<ExtensionJobHandler />} />
                    <Route path="/login" element={<Login />} />

                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
                <Toaster />
            </div>
        </BrowserRouter>
    );
}
