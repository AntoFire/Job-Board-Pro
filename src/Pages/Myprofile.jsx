import React, { useState, useEffect } from "react";
import ProfileSidebar from "@/components/profile/ProfileSidebar";
import ExperienceSection from "@/components/profile/ExperienceSection";
import EducationSection from "@/components/profile/EducationSection";
import { parseCVWithGemini } from "@/utils/aiCVParser";
import { useToast } from "@/components/ui/use-toast";

const MyProfile = () => {
    const { toast } = useToast();
    const [isUploadingCV, setIsUploadingCV] = useState(false);
    const [uploadProgress, setUploadProgress] = useState("");
    const [user, setUser] = useState({
        full_name: "Antonin Creignou", // Mock or fetched
        email: "antonin.creignou@gmail.com",
        role: "student"
    });

    const [formData, setFormData] = useState({
        bio: "",
        skills: [],
        preferred_industries: [],
        language: "en",
        certifications: [],
        professional_experience: [],
        education: [],
        cv_file_url: ""
    });

    // Load initial data (Mock for now, or from backend if I knew the fetch logic)
    // Assuming empty start or local storage. Kept simple for restoration.

    const handleCVUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploadingCV(true);
        setUploadProgress("Starting...");

        try {
            const result = await parseCVWithGemini(file, (msg) => setUploadProgress(msg));

            if (!result.success) {
                throw new Error(result.error);
            }

            const { data, raw } = result;
            // raw can be used for debugging if needed

            setFormData(prev => ({
                ...prev,
                skills: [...new Set([...prev.skills, ...data.skills])],
                preferred_industries: [...new Set([...prev.preferred_industries, ...data.preferred_industries])],
                bio: (!prev.bio || prev.bio.length < 20) ? (data.bio || prev.bio) : prev.bio,
                education: [...prev.education, ...data.education],
                professional_experience: [...prev.professional_experience, ...data.professional_experience],
                certifications: [...new Set([...prev.certifications, ...data.certifications])],
                cv_file_url: data.cv_file_url
            }));

            toast({
                title: "CV Analyzed Successfully",
                description: `Extracted ${data.professional_experience.length} jobs, ${data.education.length} schools, ${data.skills.length} skills.`,
                variant: "default",
                className: "bg-green-50 border-green-200 text-green-900"
            });

        } catch (error) {
            console.error("CV Upload Critical Error:", error);
            toast({
                title: "Analysis Failed",
                description: error.message,
                variant: "destructive"
            });
        } finally {
            setIsUploadingCV(false);
            setUploadProgress("");
            e.target.value = ''; // Reset input
        }
    };

    // Handlers for sections
    const handleAddExperience = () => {
        setFormData(prev => ({
            ...prev,
            professional_experience: [{ title: "", company: "", description: "", id: Date.now() }, ...prev.professional_experience]
        }));
    };
    const handleRemoveExperience = (index) => {
        setFormData(prev => ({
            ...prev,
            professional_experience: prev.professional_experience.filter((_, i) => i !== index)
        }));
    };
    const handleUpdateExperience = (index, updatedExp) => {
        setFormData(prev => ({
            ...prev,
            professional_experience: prev.professional_experience.map((exp, i) => i === index ? updatedExp : exp)
        }));
    };

    const handleAddEducation = () => {
        setFormData(prev => ({
            ...prev,
            education: [{ degree: "", institution: "", description: "", id: Date.now() }, ...prev.education]
        }));
    };
    const handleRemoveEducation = (index) => {
        setFormData(prev => ({
            ...prev,
            education: prev.education.filter((_, i) => i !== index)
        }));
    };
    const handleUpdateEducation = (index, updatedEdu) => {
        setFormData(prev => ({
            ...prev,
            education: prev.education.map((edu, i) => i === index ? updatedEdu : edu)
        }));
    };

    // Skill Handlers passed to Sidebar
    const onAddSkill = (skill) => setFormData(prev => ({ ...prev, skills: [...prev.skills, skill] }));
    const onRemoveSkill = (skill) => setFormData(prev => ({ ...prev, skills: prev.skills.filter(s => s !== skill) }));

    const onAddCertification = (cert) => setFormData(prev => ({ ...prev, certifications: [...prev.certifications, cert] }));
    const onRemoveCertification = (cert) => setFormData(prev => ({ ...prev, certifications: prev.certifications.filter(c => c !== cert) }));


    return (
        <div className="flex flex-col md:flex-row gap-6 p-6 max-w-7xl mx-auto">
            {/* Sidebar */}
            <div className="w-full md:w-1/3 lg:w-1/4 shrink-0">
                <ProfileSidebar
                    user={user}
                    formData={formData}
                    setFormData={setFormData}
                    handleCVUpload={handleCVUpload}
                    isUploadingCV={isUploadingCV}
                    uploadProgress={uploadProgress}
                    industryOptions={["Technology", "Finance", "Healthcare", "Education", "Consulting", "Retail"]}
                    onAddSkill={onAddSkill}
                    onRemoveSkill={onRemoveSkill}
                    onAddCertification={onAddCertification}
                    onRemoveCertification={onRemoveCertification}
                />
            </div>

            {/* Main Content */}
            <div className="flex-1 space-y-8">
                <div className="space-y-6">
                    <h2 className="text-2xl font-bold text-gray-800">Professional Experience</h2>
                    <ExperienceSection
                        experience={formData.professional_experience}
                        onAdd={handleAddExperience}
                        onUpdate={handleUpdateExperience}
                        onRemove={handleRemoveExperience}
                    />
                </div>

                <div className="space-y-6 pt-6 border-t border-gray-100">
                    <h2 className="text-2xl font-bold text-gray-800">Education</h2>
                    <EducationSection
                        education={formData.education}
                        onAdd={handleAddEducation}
                        onUpdate={handleUpdateEducation} // Assuming prop name
                        onRemove={handleRemoveEducation}
                    />
                </div>
            </div>
        </div>
    );
};

export default MyProfile;
