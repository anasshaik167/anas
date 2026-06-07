import { GoogleGenerativeAI } from '@google/generative-ai'
import { getConfig } from './config'
import type { Lead } from './types'

const GEMMA_MODEL = 'gemma-3-27b-it'

function getGemmaClient() {
  const config = getConfig()
  if (!config.geminiKey) throw new Error('Gemma API key not configured')
  return new GoogleGenerativeAI(config.geminiKey)
}

async function generateText(prompt: string): Promise<string> {
  const genAI = getGemmaClient()
  const model = genAI.getGenerativeModel({ model: GEMMA_MODEL })
  const result = await model.generateContent(prompt)
  return result.response.text()
}

export async function generateAuditReport(lead: Lead): Promise<string> {
  const prompt = `You are an expert business automation consultant. Analyze this business and generate a detailed audit report.

Business: ${lead.business_name}
Industry: ${lead.industry || 'Unknown'}
Website: ${lead.website || 'Not provided'}
Revenue Estimate: ${lead.revenue_estimate ? '$' + lead.revenue_estimate.toLocaleString() : 'Unknown'}
Employee Count: ${lead.employee_count || 'Unknown'}
Country: ${lead.country}

Generate a concise audit report covering:
1. Key automation opportunities
2. Revenue leak points
3. Estimated ROI from automation
4. Top 3 recommended solutions
5. Priority recommendation

Format as a professional report, be specific and actionable. Keep under 400 words.`

  return generateText(prompt)
}

export async function generateColdEmail(lead: Lead): Promise<string> {
  const prompt = `You are an expert cold email copywriter specializing in B2B automation services. Write a personalized cold email.

Target Business: ${lead.business_name}
Industry: ${lead.industry || 'Business'}
Owner/Contact: ${lead.owner_name || 'Business Owner'}
Website: ${lead.website || ''}
Revenue: ${lead.revenue_estimate ? '$' + lead.revenue_estimate.toLocaleString() : 'Unknown'}

Write a cold email that:
- Has a compelling subject line
- Opens with a specific observation about their business
- Identifies a key pain point for their industry
- Offers a clear solution (AI automation/workflow automation)
- Includes a soft CTA for a 15-minute discovery call
- Feels personal, not templated
- Under 200 words

Format:
Subject: [subject line]

[email body]`

  return generateText(prompt)
}

export async function classifyReply(emailContent: string): Promise<string> {
  const prompt = `You are an expert email reply classifier for a B2B sales automation agency. Classify this email reply.

Email Reply:
"${emailContent}"

Classify as one of:
- INTERESTED: Prospect wants to learn more or schedule a call
- NOT_NOW: Interested but timing is wrong
- NOT_INTERESTED: Clearly not interested, unsubscribe request
- OBJECTION: Has specific objections that need addressing
- MEETING_SET: Has agreed to meet or scheduled a call
- OUT_OF_OFFICE: Auto-reply or OOO message

Respond with:
CLASSIFICATION: [category]
CONFIDENCE: [High/Medium/Low]
SUGGESTED_ACTION: [what to do next in 1 sentence]`

  return generateText(prompt)
}

export async function detectAutomationOpportunities(lead: Lead): Promise<string> {
  const prompt = `You are an AI automation expert. Identify automation opportunities for this business.

Business: ${lead.business_name}
Industry: ${lead.industry || 'General Business'}
Size: ${lead.employee_count || 'Small'} employees
Revenue: ${lead.revenue_estimate ? '$' + lead.revenue_estimate.toLocaleString() : 'Unknown'}

Identify the top 5 specific automation opportunities. For each:
- Process name
- Current pain (what they're doing manually)
- Automation solution
- Time saved per week
- Estimated revenue impact

Be specific to their industry. Format as a numbered list.`

  return generateText(prompt)
}

export async function generateFollowUpEmail(lead: Lead, previousEmail: string, daysSince: number): Promise<string> {
  const prompt = `Write a follow-up email for a B2B prospect who hasn't replied.

Business: ${lead.business_name}
Owner: ${lead.owner_name || 'Business Owner'}
Days since first email: ${daysSince}
Previous email context: ${previousEmail.substring(0, 200)}...

Write a brief, value-add follow-up under 100 words. Reference a specific industry insight or quick win. Include a clear CTA. Do not be pushy.

Format:
Subject: [subject]

[body]`

  return generateText(prompt)
}

export async function generateProposal(lead: Lead): Promise<string> {
  const prompt = `Generate a concise service proposal for an AI automation agency.

Client: ${lead.business_name}
Industry: ${lead.industry || 'Business'}
Deal Size: $${lead.deal_size.toLocaleString()}
Notes: ${lead.notes || 'Standard automation package'}

Create a proposal with:
1. Executive Summary (2 sentences)
2. Identified Problems (3 bullet points)
3. Proposed Solutions (3 automation systems)
4. Investment & ROI (reference deal size, project 3x ROI)
5. Next Steps

Keep under 500 words. Professional tone.`

  return generateText(prompt)
}

export async function scoreLeadPotential(lead: Lead): Promise<{ score: number; reasoning: string }> {
  const prompt = `Score this lead's potential as a B2B automation client from 1-100.

Business: ${lead.business_name}
Industry: ${lead.industry || 'Unknown'}
Revenue: ${lead.revenue_estimate ? '$' + lead.revenue_estimate.toLocaleString() : 'Unknown'}
Employees: ${lead.employee_count || 'Unknown'}
Website: ${lead.website ? 'Yes' : 'No'}
Current Status: ${lead.status}

Respond in JSON:
{"score": number, "reasoning": "2-3 sentence explanation"}`

  const text = await generateText(prompt)
  try {
    const match = text.match(/\{[\s\S]*\}/)
    if (match) return JSON.parse(match[0]) as { score: number; reasoning: string }
  } catch {
    // fall through to default
  }
  return { score: 50, reasoning: text.substring(0, 200) }
}
