import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { GraduationCap, Plus, Trash2 } from "lucide-react";

export default function EducationSection({ education, onAdd, onRemove, onUpdate }) {
    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-indigo-600" />
                    <h2 className="text-xl font-semibold text-gray-900">Education</h2>
                </div>
                <Button
                    type="button"
                    onClick={onAdd}
                    size="sm"
                    className="bg-indigo-600 hover:bg-indigo-700"
                >
                    <Plus className="w-4 h-4 mr-1" />
                    Add Education
                </Button>
            </div>

            {education.length === 0 ? (
                <Card className="bg-gray-50 border-dashed border-2 border-gray-200">
                    <CardContent className="flex flex-col items-center justify-center p-6 text-center">
                        <GraduationCap className="w-8 h-8 text-gray-300 mb-2" />
                        <p className="text-sm text-gray-500">No education added yet.</p>
                        <Button variant="link" onClick={onAdd} className="text-indigo-600 mt-1">
                            Add your education history
                        </Button>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-4">
                    {education.map((edu, index) => (
                        <Card key={index} className="bg-white border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                            <CardContent className="p-5 space-y-4">
                                <div className="flex items-start justify-between">
                                    <h4 className="font-semibold text-sm text-gray-900 bg-gray-100 px-2 py-1 rounded">
                                        Education {index + 1}
                                    </h4>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => onRemove(index)}
                                        className="h-8 w-8 text-gray-400 hover:text-red-600 hover:bg-red-50"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs text-gray-500 uppercase tracking-wide">Degree</Label>
                                        <Input
                                            value={edu.degree}
                                            onChange={(e) => onUpdate(index, "degree", e.target.value)}
                                            placeholder="e.g. Bachelor of Science"
                                            className="bg-gray-50/50"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs text-gray-500 uppercase tracking-wide">Institution</Label>
                                        <Input
                                            value={edu.institution}
                                            onChange={(e) => onUpdate(index, "institution", e.target.value)}
                                            placeholder="e.g. University of Technology"
                                            className="bg-gray-50/50"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs text-gray-500 uppercase tracking-wide">Field of Study</Label>
                                        <Input
                                            value={edu.field_of_study}
                                            onChange={(e) => onUpdate(index, "field_of_study", e.target.value)}
                                            placeholder="e.g. Computer Science"
                                            className="bg-gray-50/50"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-gray-500 uppercase tracking-wide">Start Year</Label>
                                            <Input
                                                type="number"
                                                value={edu.start_year}
                                                onChange={(e) => onUpdate(index, "start_year", e.target.value)}
                                                placeholder="2018"
                                                className="bg-gray-50/50"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-gray-500 uppercase tracking-wide">End Year</Label>
                                            <Input
                                                type="number"
                                                value={edu.end_year}
                                                onChange={(e) => onUpdate(index, "end_year", e.target.value)}
                                                placeholder="2022"
                                                className="bg-gray-50/50"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs text-gray-500 uppercase tracking-wide">Description</Label>
                                    <Textarea
                                        value={edu.description}
                                        onChange={(e) => onUpdate(index, "description", e.target.value)}
                                        placeholder="Notable achievements, activities, or societies..."
                                        className="h-20 bg-gray-50/50 resize-y"
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
