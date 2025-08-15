// Form Management
let currentStep = 1;
const totalSteps = 5; // Updated to 5 steps
let leadData = null;
let userRowId = null; // Track the user's row in Google Sheets

// ChatGPT API Configuration
// API key will be provided by user or stored securely
const OPENAI_API_KEY = ''; // Remove this - we'll handle it differently

// Google Sheets Configuration
const GOOGLE_SHEETS_URL = 'https://docs.google.com/spreadsheets/d/1AjM71h7m0ai9hs_foX0nTFbOrBcYojJk95gUT6lziNc/edit?usp=sharing';
const GOOGLE_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx3IK4ycG-rE9OzWAGoPdBubZ4wN9lRvGCqdh_mve43F3xoqfDvmINSn51ONOYQNsjU/exec';

// DOM Elements
const leadCapture = document.getElementById('leadCapture');
const campaignBuilder = document.getElementById('campaignBuilder');
const leadForm = document.getElementById('leadForm');
const form = document.getElementById('campaignForm');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const submitBtn = document.getElementById('submitBtn');
const modal = document.getElementById('resultsModal');
const resultsContent = document.getElementById('resultsContent');
const closeBtn = document.querySelector('.close');

// Initialize form
document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
});

function setupEventListeners() {
    // Lead form submission
    leadForm.addEventListener('submit', handleLeadSubmission);
    
    // Campaign form navigation
    nextBtn.addEventListener('click', nextStep);
    prevBtn.addEventListener('click', previousStep);
    submitBtn.addEventListener('click', generateCampaign);
    closeBtn.addEventListener('click', closeModal);
    
    // Close modal when clicking outside
    window.addEventListener('click', function(event) {
        if (event.target === modal) {
            closeModal();
        }
    });

    // Form validation on input
    const requiredFields = form.querySelectorAll('[required]');
    requiredFields.forEach(field => {
        field.addEventListener('input', validateCurrentStep);
        field.addEventListener('change', validateCurrentStep);
    });
}

async function handleLeadSubmission(event) {
    event.preventDefault();
    
    const formData = new FormData(leadForm);
    leadData = {
        name: formData.get('leadName'),
        email: formData.get('leadEmail'),
        linkedin: ''
    };
    
    // Show loading state
    const submitBtn = leadForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<div class="loading"></div> Processing...';
    submitBtn.disabled = true;
    
    try {
        // Create new row in Google Sheets and get row ID
        userRowId = await createUserRow(leadData);
        
        // Show campaign builder
        leadCapture.style.display = 'none';
        campaignBuilder.style.display = 'block';
        
        // Show success message
        showSuccessMessage();
        
    } catch (error) {
        console.error('Error submitting lead:', error);
        console.error('Error details:', error.message);
        alert(`Error: ${error.message}\n\nPlease check the console for more details.`);
    } finally {
        // Reset button
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

async function createUserRow(data) {
    // Create a new row for the user and return the row ID
    console.log('Creating new user row in Google Sheets:', data);
    
    // Check if this is the first user (no existing data in localStorage)
    const isFirstUser = !localStorage.getItem('campaignBuilderUsers');
    
    try {
        // Implement actual Google Sheets integration
        const response = await fetch(`${GOOGLE_APPS_SCRIPT_URL}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                action: 'createRow',
                isFirstUser: isFirstUser,
                name: data.name,
                email: data.email,
                timestamp: new Date().toISOString()
            })
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Response not ok:', response.status, errorText);
            throw new Error(`HTTP ${response.status}: ${errorText}`);
        }
        
        const result = await response.json();
        console.log('Google Sheets response:', result);
        
        if (result.error) {
            throw new Error(result.message || 'Unknown error from Google Sheets');
        }
        
        // Store user info locally for tracking
        const users = JSON.parse(localStorage.getItem('campaignBuilderUsers') || '[]');
        users.push({ rowId: result.rowId, name: data.name, email: data.email });
        localStorage.setItem('campaignBuilderUsers', JSON.stringify(users));
        
        return result.rowId;
        
    } catch (error) {
        console.error('Error in createUserRow:', error);
        throw new Error(`Failed to create user row: ${error.message}`);
    }
}

function showSuccessMessage() {
    const message = document.createElement('div');
    message.className = 'success-message';
    message.innerHTML = `
        <div style="background: #d4edda; color: #155724; padding: 15px; border-radius: 8px; margin-bottom: 20px; text-align: center;">
            <i class="fas fa-check-circle"></i> 
            <strong>Welcome!</strong> Your information has been saved. 
            ${leadData.linkedin ? 'You\'ll receive LinkedIn appointment setter instructions shortly!' : ''}
        </div>
    `;
    
    campaignBuilder.insertBefore(message, campaignBuilder.firstChild);
    
    // Remove message after 5 seconds
    setTimeout(() => {
        if (message.parentNode) {
            message.remove();
        }
    }, 5000);
}

function updateProgress() {
    const progress = (currentStep / totalSteps) * 100;
    progressFill.style.width = progress + '%';
    progressText.textContent = `Step ${currentStep} of ${totalSteps}`;
}

function showStep(step) {
    // Hide all steps
    document.querySelectorAll('.form-step').forEach(s => s.classList.remove('active'));
    
    // Show current step
    document.getElementById(`step${step}`).classList.add('active');
    
    // Update navigation buttons
    prevBtn.style.display = step === 1 ? 'none' : 'flex';
    nextBtn.style.display = step === totalSteps ? 'none' : 'flex';
    submitBtn.style.display = step === totalSteps ? 'flex' : 'none';
    
    updateProgress();
}

async function nextStep() {
    if (validateCurrentStep()) {
        // Save current step data before moving to next step
        await saveStepData(currentStep);
        
        if (currentStep < totalSteps) {
            currentStep++;
            showStep(currentStep);
        }
    }
}

function previousStep() {
    if (currentStep > 1) {
        currentStep--;
        showStep(currentStep);
    }
}

function validateCurrentStep() {
    const currentStepElement = document.getElementById(`step${currentStep}`);
    const requiredFields = currentStepElement.querySelectorAll('[required]');
    let isValid = true;
    
    requiredFields.forEach(field => {
        if (!field.value.trim()) {
            isValid = false;
            field.style.borderColor = '#dc3545';
        } else {
            field.style.borderColor = '#e9ecef';
        }
    });
    
    // Special validation for chip selectors
    const chipSelectors = currentStepElement.querySelectorAll('.chip-selector');
    chipSelectors.forEach(selector => {
        const checkedChips = selector.querySelectorAll('input[type="checkbox"]:checked');
        if (checkedChips.length === 0 && selector.querySelector('input[required]')) {
            isValid = false;
            selector.style.borderColor = '#dc3545';
        } else {
            selector.style.borderColor = 'transparent';
        }
    });
    
    // Special validation for radio groups
    const radioGroups = currentStepElement.querySelectorAll('.radio-group');
    radioGroups.forEach(group => {
        const checkedRadio = group.querySelector('input[type="radio"]:checked');
        if (!checkedRadio && group.querySelector('input[required]')) {
            isValid = false;
            group.style.borderColor = '#dc3545';
        } else {
            group.style.borderColor = 'transparent';
        }
    });
    
    return isValid;
}

async function generateCampaign(event) {
    event.preventDefault();
    
    if (!validateCurrentStep()) {
        return;
    }
    
    // Show loading state
    submitBtn.innerHTML = '<div class="loading"></div> Generating Campaign...';
    submitBtn.disabled = true;
    
    try {
        // Save the final step data first
        await saveStepData(currentStep);
        
        const formData = new FormData(form);
        const campaignData = Object.fromEntries(formData);
        
        // Add lead data to campaign data
        campaignData.leadName = leadData.name;
        campaignData.leadEmail = leadData.email;
        campaignData.leadLinkedIn = campaignData.leadLinkedIn || '';
        
        // Handle multiple checkbox values
        campaignData.seniority = Array.from(form.querySelectorAll('input[name="seniority"]:checked'))
            .map(cb => cb.value);
        campaignData.toneToAvoid = Array.from(form.querySelectorAll('input[name="toneToAvoid"]:checked'))
            .map(cb => cb.value);
        
        // Generate campaign using secure backend
        const aiResponse = await generateCampaignWithAI(campaignData);
        displayResults(aiResponse.results);
        
        // Send final campaign data to Google Sheets
        await sendCampaignToGoogleSheets(campaignData, aiResponse.results);
        
    } catch (error) {
        console.error('Error generating campaign:', error);
        alert('Error generating campaign. Please try again.');
    } finally {
        // Reset button
        submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Generate Campaign';
        submitBtn.disabled = false;
    }
}

async function saveStepData(step) {
    if (!userRowId) return;
    
    const stepElement = document.getElementById(`step${step}`);
    const formData = new FormData(stepElement);
    const stepData = Object.fromEntries(formData);
    
    // Handle multiple checkbox values for this step
    const chipSelectors = stepElement.querySelectorAll('.chip-selector');
    chipSelectors.forEach(selector => {
        const name = selector.querySelector('input').name;
        const checkedValues = Array.from(selector.querySelectorAll('input:checked'))
            .map(cb => cb.value);
        stepData[name] = checkedValues;
    });
    
    console.log(`Saving step ${step} data for user ${userRowId}:`, stepData);
    
    try {
        // Implement actual Google Sheets integration
        const response = await fetch(`${GOOGLE_APPS_SCRIPT_URL}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                action: 'updateRow',
                rowId: userRowId,
                step: step,
                data: stepData,
                timestamp: new Date().toISOString()
            })
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Response not ok:', response.status, errorText);
            throw new Error(`HTTP ${response.status}: ${errorText}`);
        }
        
        const result = await response.json();
        console.log('Step data saved successfully:', result);
        
    } catch (error) {
        console.error('Error saving step data:', error);
        // Don't throw error here to avoid breaking the user experience
    }
}

async function sendCampaignToGoogleSheets(campaignData, results) {
    // Send final campaign data and results to Google Sheets
    console.log('Sending final campaign data to Google Sheets:', {
        rowId: userRowId,
        lead: leadData,
        campaign: campaignData,
        results: results
    });
    
    try {
        // Implement actual Google Sheets integration
        const response = await fetch(`${GOOGLE_APPS_SCRIPT_URL}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                action: 'finalizeRow',
                rowId: userRowId,
                campaignData: campaignData,
                results: results,
                timestamp: new Date().toISOString()
            })
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Response not ok:', response.status, errorText);
            throw new Error(`HTTP ${response.status}: ${errorText}`);
        }
        
        const result = await response.json();
        console.log('Campaign data saved successfully:', result);
        
    } catch (error) {
        console.error('Error saving campaign data:', error);
        // Don't throw error here to avoid breaking the user experience
    }
}

async function generateCampaignWithAI(data) {
    // Use secure backend AI generation (API key not exposed to frontend)
    const response = await fetch(`${GOOGLE_APPS_SCRIPT_URL}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            action: 'generateCampaign',
            campaignData: data,
            timestamp: new Date().toISOString()
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('Response not ok:', response.status, errorText);
        throw new Error(`HTTP ${response.status}: ${errorText}`);
    }

    const result = await response.json();
    console.log('AI generation response:', result);
    
    if (result.error) {
        throw new Error(result.message || 'Unknown error from AI generation');
    }
    
    return result;
}

// AI generation is now handled securely in the Google Apps Script backend

function displayResults(results) {
    const html = `
        <div class="campaign-results">
            <h2>🚀 Your AI-Generated Campaign Strategy</h2>
            
            <div class="highlight">
                <h3>Campaign Overview</h3>
                ${results.overview}
            </div>
            
            <div class="section">
                <h3>📱 LinkedIn Strategy</h3>
                ${results.linkedinStrategy}
            </div>
            
            <div class="section">
                <h3>📧 Email Strategy</h3>
                ${results.emailStrategy}
            </div>
            
            <div class="section">
                <h3>🎯 Trigger Events to Watch</h3>
                ${results.triggerEvents}
            </div>
            
            <div class="section">
                <h3>🚀 Next Steps</h3>
                ${results.nextSteps}
            </div>
            
            <div class="section">
                <h3>📊 Success Metrics</h3>
                ${results.successMetrics}
            </div>
            
            <div class="highlight">
                <h3>Ready to Launch?</h3>
                <p>This AI-generated campaign strategy is tailored specifically to your offer and target market. Start implementing the LinkedIn and email strategies immediately for best results.</p>
                <p style="margin-top: 15px;"><strong>Next Step:</strong> Schedule a consultation call to discuss implementation and get started with your campaign.</p>
                ${leadData.linkedIn ? '<p style="margin-top: 10px; color: #0bacff;"><i class="fas fa-gift"></i> <strong>Bonus:</strong> Check your email for LinkedIn appointment setter instructions!</p>' : ''}
            </div>
        </div>
    `;
    
    resultsContent.innerHTML = html;
    modal.style.display = 'block';
}

function closeModal() {
    modal.style.display = 'none';
}

// Keyboard navigation
document.addEventListener('keydown', function(event) {
    if (event.key === 'Enter' && event.ctrlKey) {
        if (currentStep === totalSteps) {
            generateCampaign(event);
        } else {
            nextStep();
        }
    }
    
    if (event.key === 'ArrowLeft' && event.ctrlKey) {
        previousStep();
    }
    
    if (event.key === 'ArrowRight' && event.ctrlKey) {
        nextStep();
    }
});
