
export const getFollowUpCheck = (job) => {
    // Only show reminders for jobs in the "Applied" column
    if (job.status !== "Applied" || !job.created_date) {
        return null;
    }

    const createdDate = new Date(job.created_date);
    const today = new Date();

    // Calculate difference in days
    const diffTime = Math.abs(today - createdDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // Logic: 
    // > 6 days => Follow-up 2 (Urgent)
    // > 3 days => Follow-up 1 (Warning)

    if (diffDays >= 6) {
        return {
            label: "Follow-up 2",
            color: "bg-red-50 text-red-700 border-red-200",
            iconColor: "text-red-500",
            urgent: true
        };
    }

    if (diffDays >= 3) {
        return {
            label: "Follow-up 1",
            color: "bg-amber-50 text-amber-700 border-amber-200",
            iconColor: "text-amber-500",
            urgent: false
        };
    }

    return null;
};
