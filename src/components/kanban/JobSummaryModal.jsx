
import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles, ExternalLink, RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import ReactMarkdown from "react-markdown";

export default function JobSummaryModal({ job, isOpen, onClose }) {
  const [isLoading, setIsLoading] = useState(false);
  const [summary, setSummary] = useState("");
  const [conversation, setConversation] = useState(null);

  useEffect(() => {
    if (isOpen && job) {
      generateSummary();
    }
    
    return () => {
      setSummary("");
      setConversation(null);
    };
  }, [isOpen, job]);

  const generateSummary = async () => {
    setIsLoading(true);
    setSummary("");

    try {
      // Get current user profile
      const user = await base44.auth.me();

      // Create a new conversation with the job summarizer agent
      const newConversation = await base44.agents.createConversation({
        agent_name: "job_summarizer",
        metadata: {
          name: `Summary for ${job.title} at ${job.company}`,
          job_id: job.id
        }
      });

      setConversation(newConversation);

      // Prepare the prompt for the agent with user profile data
      let prompt = `Please analyze and summarize this job application based on my profile:\n\n`;
      prompt += `**Job Title:** ${job.title}\n`;
      prompt += `**Company:** ${job.company}\n`;
      if (job.location) prompt += `**Location:** ${job.location}\n`;
      if (job.deadline) prompt += `**Application Deadline:** ${job.deadline}\n`;
      if (job.job_link) prompt += `**Job Posting URL:** ${job.job_link}\n`;
      if (job.notes) prompt += `**Additional Notes:** ${job.notes}\n`;
      
      prompt += `\n--- My Profile ---\n`;
      prompt += `**My Skills:** ${user?.skills?.join(', ') || 'Not specified'}\n`;
      prompt += `**Preferred Industries:** ${user?.preferred_industries?.join(', ') || 'Not specified'}\n`;
      if (user?.education?.length > 0) {
        prompt += `**Education:**\n`;
        user.education.forEach(edu => {
          prompt += `  - ${edu.degree} in ${edu.field_of_study} from ${edu.institution} (${edu.start_year} - ${edu.end_year})\n`;
        });
      }
      if (user?.professional_experience?.length > 0) {
        prompt += `**Professional Experience:**\n`;
        user.professional_experience.forEach(exp => {
          prompt += `  - ${exp.title} at ${exp.company} (${exp.start_date} - ${exp.current ? 'Present' : exp.end_date})\n`;
        });
      }
      if (user?.certifications?.length > 0) prompt += `**Certifications:** ${user.certifications.join(', ')}\n`;
      if (user?.bio) prompt += `**Bio:** ${user.bio}\n`;
      if (user?.language) prompt += `**Preferred Language:** ${user.language}\n`;
      
      prompt += `\nPlease provide a comprehensive summary of this role and a personalized qualification match score for me based on my profile.`;

      // Subscribe to conversation updates to get streaming responses
      const unsubscribe = base44.agents.subscribeToConversation(newConversation.id, (data) => {
        // Find the assistant's latest message
        const assistantMessages = data.messages.filter(m => m.role === 'assistant');
        if (assistantMessages.length > 0) {
          const latestMessage = assistantMessages[assistantMessages.length - 1];
          setSummary(latestMessage.content || "");
          
          // Check if the message is complete (no longer streaming)
          if (latestMessage.content && !data.is_streaming) {
            setIsLoading(false);
          }
        }
      });

      // Send the message to the agent
      await base44.agents.addMessage(newConversation, {
        role: "user",
        content: prompt
      });

      // Cleanup subscription after 30 seconds (in case something goes wrong)
      setTimeout(() => {
        unsubscribe();
        if (isLoading) {
          setIsLoading(false);
        }
      }, 30000);

    } catch (error) {
      console.error("Error generating summary:", error);
      setSummary("Sorry, I couldn't generate a summary for this job. Please try again.");
      setIsLoading(false);
    }
  };

  const handleRegenerate = () => {
    generateSummary();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-xl font-bold text-gray-900 line-clamp-2">
                {job?.title}
              </DialogTitle>
              <p className="text-sm text-indigo-600 font-medium mt-1">
                {job?.company}
              </p>
              {job?.location && (
                <p className="text-sm text-gray-500 mt-1">
                  {job.location}
                </p>
              )}
            </div>
            <div className="flex gap-2 flex-shrink-0">
              {job?.job_link && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(job.job_link, '_blank')}
                  className="gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  View Post
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleRegenerate}
                disabled={isLoading}
                className="gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                Regenerate
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto mt-4">
          {isLoading && !summary ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="relative">
                <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
                <Sparkles className="w-6 h-6 text-yellow-500 absolute top-0 right-0 animate-pulse" />
              </div>
              <p className="text-gray-600 text-center">
                Analyzing job posting...
              </p>
            </div>
          ) : summary ? (
            <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-lg p-6">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <h3 className="font-semibold text-gray-900">AI-Generated Summary</h3>
                {isLoading && (
                  <Loader2 className="w-4 h-4 text-indigo-600 animate-spin ml-2" />
                )}
              </div>
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown
                  components={{
                    h1: ({ children }) => <h1 className="text-xl font-bold text-gray-900 mt-4 mb-2">{children}</h1>,
                    h2: ({ children }) => <h2 className="text-lg font-semibold text-gray-900 mt-3 mb-2">{children}</h2>,
                    h3: ({ children }) => <h3 className="text-base font-semibold text-gray-900 mt-2 mb-1">{children}</h3>,
                    p: ({ children }) => <p className="text-gray-700 mb-2 leading-relaxed">{children}</p>,
                    ul: ({ children }) => <ul className="list-disc list-inside space-y-1 mb-3 text-gray-700">{children}</ul>,
                    ol: ({ children }) => <ol className="list-decimal list-inside space-y-1 mb-3 text-gray-700">{children}</ol>,
                    li: ({ children }) => <li className="ml-2">{children}</li>,
                    strong: ({ children }) => <strong className="font-semibold text-gray-900">{children}</strong>,
                    code: ({ children }) => <code className="bg-white px-1.5 py-0.5 rounded text-sm text-indigo-600">{children}</code>,
                  }}
                >
                  {summary}
                </ReactMarkdown>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <Sparkles className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p>No summary available</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
