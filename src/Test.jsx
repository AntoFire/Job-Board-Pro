import React from 'react';
import JobCard from "@/components/kanban/JobCard";
import { Button } from "@/components/ui/button";

const dummyJob = {
    id: '1',
    title: 'Test Job Engineer',
    company: 'Test Corp',
    location: 'Remote',
    created_date: new Date().toISOString(),
    status: 'Applied',
    tags: ['React', 'Node']
};

export default function Test() {
    return (
        <div style={{ padding: 40, background: '#f0f9ff' }}>
            <h1 id="test-header">TEST JOB CARD</h1>
            <div className="w-80">
                <JobCard
                    job={dummyJob}
                    isSelectionMode={false}
                    isSelected={false}
                    onDelete={() => console.log('delete')}
                    onUpdate={() => console.log('update')}
                    onToggleSelect={() => console.log('toggle')}
                />
            </div>
        </div>
    );
}
