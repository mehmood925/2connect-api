'use strict';
const { v4: uuidv4 } = require('uuid');
const now = () => new Date();

const SECTIONS = [
  { 
    title: 'Your Professional Identity & Foundation',
    code: 'identity',
    description: `Let's build your professional persona through a conversational experience. We'll help you define your goals, Identify ideal connections, and personalize your networking approach.`,         
    display_order: 1 
  },
  { 
    title: 'Your Core Objectives',  
    code: 'core_objectives',
    description: `Share your key professional objectives to help us connect you with valuable opportunities and collaborations.`,         
    display_order: 2 
  },
  { 
    title: 'Defining Your Ideal Connections',
    code: 'ideal_connections',
    description: `Let us know your primary professional goal so our AI can start building your ideal network of connections.`,         
    display_order: 3 
  },
  { 
    title: 'Your Network Styles & Preferences',      
    code: 'style_prefs',
    description: ``,         
    display_order: 4 
  },
  { 
    title: 'Extra',            
    code: 'extra',
    description: ``,         
    display_order: 5 
  },
];

const QUESTIONS = [
  // SECTION 1: identity
  {
    section: 'identity',
    code: 'gender',
    prompt: 'What is your gender?',
    narration: null,
    description: null,
    input_type: 'single_select',
    options: [
      { label: 'Male', value: 'male' },
      { label: 'Female', value: 'female' },
      { label: 'Other', value: 'other' },
    ],
    suggestion_chips: null,
    is_required: false,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'identity',
    code: 'age',
    prompt: 'What is your age?',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: false,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'identity',
    code: 'resume_linkedin_bio',
    prompt: 'Please select any option or all available options.',
    narration: null,
    description: null,
    input_type: 'multi_select',
    options: [
      { label: 'Upload Resume', value: 'resume' },
      { label: 'LinkedIn profile link', value: 'linkedin' },
      { label: 'Brief professional background', value: 'bio' },
    ],
    suggestion_chips: null,
    is_required: false,
    display_order: 3,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'identity',
    code: 'elevator_pitch',
    prompt: `Your "Elevator Pitch"?`,
    narration: null,
    description: 'What are you currently working on and what are you most passionate about in your professional life?',
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: false,
    display_order: 4,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'identity',
    code: 'core_strength_1',
    prompt: '1. Write about your first core strength',
    narration: 'What are the top 3 skills or areas of expertise you bring to the table in any professional relationship? Kindly provide each strength in a distinct response.',
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: false,
    display_order: 5,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'identity',
    code: 'core_strength_2',
    prompt: '2. Write about your second core strength',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: false,
    display_order: 5,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'identity',
    code: 'core_strength_3',
    prompt: '3. Write about your third core strength',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: false,
    display_order: 5,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  // SECTION 2: core_objectives
  {
    section: 'core_objectives',
    code: 'primary_goal',
    prompt: 'What is the main objective you want your AI agent to focus on? (Select one primary goal)',
    narration: null,
    description: null,
    input_type: 'single_select',
    options: [
      { label: 'Raising capital for my start-up', value: 'raising_capital' },
      { label: 'Finding investment opportunities (as a VC, angel, etc.)', value: 'investor_opportunities' },
      { label: 'Generating qualified sales leads for my business', value: 'generating_leads' },
      { label: 'Finding a mentor or career advisor', value: 'seeking_mentorship' },
      { label: 'Offering mentorship to others', value: 'offering_mentorship' },
      { label: 'Exploring strategic partnerships or collaborations', value: 'strategic_partnerships' },
      { label: 'Recruiting for a key role', value: 'recruiting' },
      { label: 'General learning and professional development', value: 'learning_dev' },
    ],
    suggestion_chips: null,
    is_required: true,
    display_order: 1,
    is_active: true,
    has_nested_question: true,
    nested_question: {
      kind: 'branches',
      branches: {
        raising_capital: [
          { 
            code: 'funding_stage',
          },
          { 
            code: 'target_check_size',
          },
          { 
            code: 'key_metrics',
          },
        ],
        investor_opportunities: [
          { 
            code: 'stage_preference',
          },
          { 
            code: 'industry_focus_areas',
          },
        ],
        generating_leads: [
          { 
            code: 'ideal_customer_profile',
          },
          { 
            code: 'buying_signals',
          },
        ],
        seeking_mentorship: [
          { 
            code: 'skills_to_learn',
          },
          { 
            code: 'career_hurdles',
          },
        ],
        offering_mentorship: [
          { 
            code: 'mentorship_areas',
          },
          { 
            code: 'ideal_mentees',
          },
        ],        
        strategic_partnerships: [
          { 
            code: 'partnership_type',
          },
          { 
            code: 'ideal_partner_profile',
          },
        ],
        recruiting: [
          { 
            code: 'role_title_responsibilities',
          },
          { 
            code: 'key_qualifications',         
          },
          { 
            code: 'culture_values',             
          },
        ],
        learning_dev: [
          { 
            code: 'topics_exploring',           
          },
          { 
            code: 'learning_style',            
          },
        ],
      },
    },
  },
  // SECTION 2: NESTED QUESTIONS
  { 
    section: 'core_objectives',
    code: 'funding_stage',
    prompt: 'What is your funding stage?',
    narration: `Let's make sure we connect you with the right investors.`,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'target_check_size',
    prompt: 'Target check size?',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'key_metrics',
    prompt: 'Key metrics to share with aligned investors?',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 3,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'stage_preference',
    prompt: 'Stage Preference?',
    narration: `Let's narrow in on the kind of investment opportunities you're looking for.`,
    description: null,
    input_type: 'multi_select',
    options: [
      {label: 'Pre-seed', value: 'pre_seed'},
      {label: 'Seed', value: 'seed'},
      {label: 'Series A', value: 'series_a'},
      {label: 'Series B+', value: 'series_b'},
      {label: 'Revenue-generating', value: 'revenue_generating'},
      {label: 'Still pre-product', value: 'still_pre_product'},
    ],
    suggestion_chips: null,
    is_required: true,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,

  },
  { 
    section: 'core_objectives',
    code: 'industry_focus_areas',
    prompt: 'Industry Focus Areas',
    narration: null,
    description: null,
    input_type: 'multi_select',
    options: [
      {label: 'AI', value: 'ai'},
      {label: 'Fintech', value: 'fintech'},
      {label: 'Health Tech', value: 'health_tech'},
      {label: 'Consumer', value: 'consumer'},
      {label: 'Deep Tech', value: 'deep_tech'},
      {label: 'Ed Tech', value: 'ed_tech'},
      {label: 'Web3', value: 'web3'},
      {label: 'Other', value: 'other'},
    ],
    suggestion_chips: null,
    is_required: true,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,

  },
  { 
    section: 'core_objectives',
    code: 'ideal_customer_profile',
    prompt: 'Describe your ideal customer profile (ICP)?',
    narration: 'Help us understand your ideal customer and what a warm lead looks like.',
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'buying_signals',
    prompt: 'What signals indicates a prospect has budget, authority and an immediate need?',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'skills_to_learn',
    prompt: 'What specific skills do you want to learn?',
    narration: `Let's match you with someone who's walked the path you are on.`,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'career_hurdles',
    prompt: 'What career hurdles are you trying to overcome?',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'mentorship_areas',
    prompt: 'What areas can you mentor in?',
    narration: 'Who benefits most from your guidance?',
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'ideal_mentees',
    prompt: 'What kind of mentees are you best suited to help?',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'partnership_type',
    prompt: 'What kind of collaboration are you seeking?',
    narration: `What types of partnerships are you looking for?`,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'ideal_partner_profile',
    prompt: 'Ideal partner profile.',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'role_title_responsibilities',
    prompt: 'Role title & responsibilities',                              
    narration: `Letts help you meet top talent`,
    description: null,
    input_type: 'text', 
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'key_qualifications',         
    prompt: `Key qualifications you're looking for`,                      
    narration: null,
    description: null,
    input_type: 'text', 
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'culture_values',             
    prompt: 'Company culture fit or values',                               
    narration: null,
    description: null,
    input_type: 'text', 
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 3,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'topics_exploring',           
    prompt: `Topics you're exploring:`,                                    
    narration: `What areas are tyou most curious about or want to grow in?`,
    description: null, 
    input_type: 'text', 
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  { 
    section: 'core_objectives',
    code: 'learning_style',            
    prompt: 'Learning style:',                                             
    narration: null,
    description: null,
    input_type: 'text', 
    options: null,
    suggestion_chips: null,
    is_required: true,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  // SECTION 3: ideal_connections
  {
    section: 'ideal_connections',
    code: 'preferred_roles_titles',
    prompt: 'Preferred roles/titles?',
    narration: `Target roles and industries?`,
    description: `What Job titles, roles are most relevent to you? Are there any instructions you wish to avoid?`,
    input_type: 'text', 
    options: null,
    suggestion_chips: {values: ['Product Managers', 'Startup Founders', 'VCs', 'Wellness Coaches']},
    is_required: false,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'ideal_connections',
    code: 'industries_of_interest',
    prompt: 'Industries of interest:',
    narration: null,
    description: 'E.g. AI, Web3',
    input_type: 'text', 
    options: null,
    suggestion_chips:  {values: ['AI', 'Web3', 'Fintech', 'HealthTech']},
    is_required: false,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'ideal_connections',
    code: 'connection_funding_stage',
    prompt: 'What is your funding stage?',
    narration: null,
    description: `Are there any specific traits, backgrounds or experiences you value in potential connections?`,
    input_type: 'text', 
    options: null,
    suggestion_chips: null,
    is_required: false,
    display_order: 3,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'ideal_connections',
    code: 'deal_breakers',
    prompt: 'Deal Breakers:',
    narration: null,
    description: `What are the absolute "Deal Breakers" or qualifiers that would make a potential connection irrelevant to you? This helps your agent filter out noise before it ever reaches you.`,
    input_type: 'text', 
    options: null,
    suggestion_chips: null,
    is_required: false,
    display_order: 3,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  // SECTION 4: style_prefs
  {
    section: 'style_prefs',
    code: 'introduction_pacing',
    prompt: 'Preferred volume of introductions',
    narration: `Introduction pacing:`,
    description: null,
    input_type: 'single_select',
    options: [
      { label: 'Quality over Quantity: Only a few highly-vetted matches', value: 'quality_over_quantity' },
      { label: `Steady Flow: A regular system of relevant connections while you're active on the platform`, value: 'steady_flow' },
      { label: 'Event-based: High volume during a specific time', value: 'event_based' },
    ],
    suggestion_chips: null,
    is_required: false,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'style_prefs',
    code: 'communication_style',
    prompt: 'What communication style do you typically prefer when meeting new people?',
    narration: `Communication Style:`,
    description: null,
    input_type: 'single_select',
    options: [
      { label: 'Formal and direct', value: 'formal_direct' },
      { label: 'Casual and conversational', value: 'casual_conversational' },
      { label: 'Data-driven and to the point', value: 'data_driven' },
    ],
    suggestion_chips: null,
    is_required: false,
    display_order: 2,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
  {
    section: 'style_prefs',
    code: 'preferred_introduction_method',
    prompt: 'Once you and a potential match both consent, how should the introduction happen?',
    narration: `Preferred Introduction Method:`,
    description: null,
    input_type: 'single_select',
    options: [
      { label: 'An AI-facilitated email connecting us both.', value: 'email_intro' },
      { label: 'A message within the Reciprocity App.', value: 'in_app_message' },
      { label: 'A scheduled 15-minute video call with a shared agenda.', value: 'video_call' },
    ],
    suggestion_chips: null,
    is_required: false,
    display_order: 3,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },

  // SECTION 5: extra
  {
    section: 'extra',
    code: 'anything_else',
    prompt: 'Share anything else?',
    narration: null,
    description: null,
    input_type: 'text',
    options: null,
    suggestion_chips: null,
    is_required: false,
    display_order: 1,
    is_active: true,
    has_nested_question: false,
    nested_question: null,
  },
];

module.exports = {
  async up(queryInterface) {
    const trx = await queryInterface.sequelize.transaction();
    try {
      const nowTs = now();

      // 1) insert sections and keep a map (title -> id)
      const codeToId = {};
      const sectionRows = SECTIONS.map(s => {
        const id = uuidv4();
        codeToId[s.code] = id;
        return {
          id,
          title: s.title,
          code: s.code,
          display_order: s.display_order,
          is_active: true,
          created_at: nowTs,
          updated_at: nowTs,
        };
      });

      await queryInterface.bulkInsert('onboarding_sections', sectionRows, { transaction: trx });

      // 2) insert questions with section_id FK
      const questionRows = QUESTIONS.map(q => ({
        id: uuidv4(),
        section_id: codeToId[q.section],
        code: q.code,
        prompt: q.prompt,
        narration: q.narration,
        description: q.description,
        input_type: q.input_type,
        options: q.options ? JSON.stringify(q.options) : null,
        suggestion_chips: q.suggestion_chips ? JSON.stringify(q.suggestion_chips) : null,
        is_required: q.is_required,
        display_order: q.display_order,
        is_active: q.is_active,
        has_nested_question: q.has_nested_question,
        nested_question: q.nested_question ? JSON.stringify(q.nested_question) : null,
        created_at: nowTs,
        updated_at: nowTs,
      }));
    
      await queryInterface.bulkInsert('onboarding_questions', questionRows, { transaction: trx });
      console.log("seeded all questions")
      await trx.commit();
    } catch (e) {
      await trx.rollback();
      throw e;
    }
  },

  async down(queryInterface) {
    const trx = await queryInterface.sequelize.transaction();
    try {
      const sectionCodes = SECTIONS.map(s => s.code);
      const questionCodes = QUESTIONS.map(q => q.code);

      // delete questions first
      await queryInterface.bulkDelete(
        'onboarding_questions',
        { code: questionCodes },
        { transaction: trx }
      );

      // then sections
      await queryInterface.bulkDelete(
        'onboarding_sections',
        { code: sectionCodes },
        { transaction: trx }
      );

      await trx.commit();
    } catch (e) {
      await trx.rollback();
      throw e;
    }
  },
};

