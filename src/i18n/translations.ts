import { BuiltInIRBStatus, PIRole, ReminderMilestone } from '../types/irb';

export type Language = 'en' | 'zh-TW';

export interface Translations {
  // Common
  appTitle: string;
  cancel: string;
  close: string;
  done: string;
  save: string;
  edit: string;
  delete: string;
  optional: string;
  required: string;
  notApplicable: string;
  unassigned: string;

  // Status & Role Display Labels
  statusLabels: Record<BuiltInIRBStatus, string>;
  roleLabels: Record<PIRole, string>;
  roleShortLabels: Record<PIRole, string>;
  milestoneShortLabels: Record<ReminderMilestone, string>;
  milestoneCompactLabels: Record<ReminderMilestone, string>;
  milestoneFullLabels: Record<ReminderMilestone, string>;

  // Auth Portal
  portal: {
    heading: string;
    headingPending: string;
    subtitle: string;
    step1Title: string;
    step1Sub: string;
    step2Title: string;
    step2Sub: string;
    step3Title: string;
    step3Sub: string;
    badgeIsolated: string;
    badgeAlerts: string;
    badgeBackup: string;
    signInWithGoogle: string;
    openingGoogle: string;
    dividerOrPassword: string;
    tabSignIn: string;
    tabRegister: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    identifierHint: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    newPasswordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    signInWithPasswordBtn: string;
    signingIn: string;
    registerWithPasswordBtn: string;
    registering: string;
    forgotPassword: string;
    resetSentSuccess: string;
    errPasswordRequired: string;
    errPasswordTooShort: string;
    errPasswordMismatch: string;
    showPasswordAria: string;
    hidePasswordAria: string;
    signedInAsPrefix: string;
    signedInAsSuffix: string;
    switchAccount: string;
    section1Details: string;
    piFullName: string;
    piFullNamePlaceholder: string;
    piEmail: string;
    piEmailHint: string;
    piEmailPlaceholder: string;
    institution: string;
    institutionPlaceholder: string;
    section2Consent: string;
    consent1Title: string;
    consent1Body: string;
    consent2Title: string;
    consent2Body: string;
    consent3Title: string;
    consent3Body: string;
    startingPortfolio: string;
    emptyWorkspace: string;
    includeSamples: string;
    creatingWorkspace: string;
    confirmAndOpen: string;
    footerSecurity: string;
    errPiNameRequired: string;
    errInvalidEmail: string;
    errAllConsentsRequired: string;
  };

  // Loading & Header
  loadingWorkspace: string;
  loadingPortfolio: string;
  header: {
    piPrefix: string;
    registeredPrefix: string;
    adminUsers: string;
    backupAndCsv: string;
    newProject: string;
    signOut: string;
    signOutTitle: string;
  };

  // Summary Cards
  summary: {
    ariaLabel: string;
    activeApproved: string;
    expiring60: string;
    expiring30: string;
    overdue: string;
    underReview: string;
    inPreparation: string;
  };

  // Toolbar & Filters
  toolbar: {
    allProjects: string;
    allStatuses: string;
    allRoles: string;
    allResponsible: string;
    allCategories: string;
    filterByStatusAria: string;
    filterByRoleAria: string;
    filterByResponsibleAria: string;
    filterByCategoryAria: string;
    searchPlaceholder: string;
    searchAria: string;
  };

  // Table
  table: {
    colProjectNameAndId: { main: string; connector?: string; idPart?: string };
    colCategory: string;
    colStatus: string;
    colResponsible: string;
    colProfessor: string;
    colPiRole: string;
    colExpiration: string;
    colReminders: string;
    colActions: string;
    toggleSortTitle: string;
    emptyFilteredTitle: string;
    emptyInitialTitle: string;
    emptyFilteredBody: string;
    emptyInitialBody: string;
    resetFilters: string;
    daysOverdue: (days: number) => string;
    expiresToday: string;
    daysRemaining: (days: number) => string;
    sent: string;
    remindToSend: string;
    upcoming: string;
    sentTooltipWithDate: (date: string) => string;
    sentTooltipNoDate: string;
    dueTooltip: (milestoneLabel: string) => string;
    upcomingTooltipWithDate: (date: string) => string;
    upcomingTooltipNoDate: string;
    legendSent: string;
    legendDue: string;
    legendUpcoming: string;
    noReminderDueYet: string;
    send6MEarly: string;
    editProjectTitle: string;
    editProjectAria: (title: string) => string;
  };

  // Footer
  footer: {
    showing: (shown: number, total: number) => string;
    registerAnotherPI: string;
    piProfileConsent: string;
    emptyCsvTemplate: string;
    exportCsv: string;
    driveAndImportBackup: string;
  };

  // Project Form Modal
  projectForm: {
    editTitle: string;
    newTitle: string;
    editSubtitle: string;
    newSubtitle: string;
    projectName: string;
    projectNamePlaceholder: string;
    protocolId: string;
    projectCategory: string;
    categoryPlaceholder: string;
    addCategoryBtn: string;
    newCategoryPlaceholder: string;
    confirmAddCategory: string;
    addingCategory: string;
    manageCustomCategories: string;
    removeCategoryAria: string;
    errCategoryEmpty: string;
    errCategoryExists: string;
    errCategorySaveFailed: string;
    irbStatus: string;
    addStatusBtn: string;
    newStatusPlaceholder: string;
    confirmAddStatus: string;
    addingStatus: string;
    manageCustomStatuses: string;
    removeStatusAria: string;
    errStatusEmpty: string;
    errStatusExists: string;
    errStatusSaveFailed: string;
    piRoleOnProject: string;
    responsiblePerson: string;
    responsiblePlaceholder: string;
    autoFillFromEmail: string;
    responsibleEmail: string;
    professorName: string;
    professorPlaceholder: string;
    professorEmail: string;
    professorEmailPlaceholder: string;
    expirationDate: string;
    approvalDate: string;
    notes: string;
    notesPlaceholder: string;
    reminderStatusTitle: string;
    reminderStatusHint: string;
    sentOn: (date: string) => string;
    markedSent: string;
    notSent: string;
    deleteProject: string;
    confirmDeletePrompt: string;
    confirmDeleteBtn: string;
    saveChanges: string;
    createProject: string;
    errTitleRequired: string;
    errResponsibleRequired: string;
    errInvalidRespEmail: string;
    errInvalidProfEmail: string;
    errExpirationRequired: string;
  };

  // Reminder Email Modal
  reminderModal: {
    titleSent: (milestoneLabel: string) => string;
    titleSend: (milestoneLabel: string) => string;
    metaRole: string;
    metaExpires: string;
    alreadySentPrefix: string;
    sentStatusBold: string;
    onDate: (date: string) => string;
    toRecipient: (email: string) => string;
    alreadySentSuffix: string;
    markAsUnsent: string;
    draftOpenedPrefix: string;
    gmailName: string;
    mailAppName: string;
    lineName: string;
    draftOpenedSuffix: string;
    markAsSent: string;
    updateSentTime: string;
    toLabel: string;
    ccLabel: string;
    ccHint: string;
    subjectLabel: string;
    bodyLabel: string;
    openInMailApp: string;
    copyEmail: string;
    copied: string;
    shareToLine: string;
    openInGmail: string;
    errValidRecipient: string;
    errValidCc: string;
    errSubjectRequired: string;
    errBodyRequired: string;
    errClipboardFailed: string;
    toastGmailOpenedTitle: string;
    toastGmailOpenedDesc: string;
    toastMailAppOpenedTitle: string;
    toastMailAppOpenedDesc: string;
    toastLineOpenedTitle: string;
    toastLineOpenedDesc: string;
    toastCopied: string;
    toastMarkedSentTitle: (milestoneLabel: string) => string;
    toastMarkedSentDesc: (title: string) => string;
    toastResetTitle: (milestoneLabel: string) => string;
  };

  // Sync & Backup Modal
  syncModal: {
    title: string;
    subtitle: string;
    autoBackupSectionTitle: string;
    autoBackupSectionDesc: (maxCount: number) => string;
    autoBackupStoredCount: (count: number, maxCount: number) => string;
    backUpNow: string;
    backingUp: string;
    refreshSnapshots: string;
    snapshotsLoading: string;
    snapshotsEmpty: string;
    snapshotsEmptyNoProjects: string;
    snapshotProjectsCount: (count: number) => string;
    snapshotLatestTag: string;
    snapshotDownloadCsv: string;
    toastBackupSaved: string;
    toastBackupSavedDesc: (date: string, count: number) => string;
    toastBackupUpToDate: string;
    toastBackupUpToDateDesc: string;
    toastBackupEmpty: string;
    toastBackupFailed: string;
    toastSnapshotCsvDownloaded: string;
    csvSectionTitle: string;
    csvSectionDesc: string;
    exportCsv: (count: number) => string;
    downloadEmptyCsv: string;
    importCsv: string;
    csvRefSummary: string;
    csvRefColHeader: string;
    csvRefColRequired: string;
    csvRefColFormat: string;
    csvParsed: (count: number, filename: string) => string;
    mergeExisting: (count: number) => string;
    dismiss: string;
    workspaceSectionTitle: string;
    workspaceSectionDesc: (count: number) => string;
    samplesOnlyWhenEmpty: string;
    restoreSamplesTitle: string;
    restoreSamplesDesc: string;
    confirmLoadExamples: string;
    loadSampleProtocols: string;
    toastCsvDownloaded: string;
    toastCsvTooLarge: string;
    toastCsvTooLargeDesc: string;
    toastCsvReadError: string;
    toastEmptyCsvDownloaded: string;
    toastEmptyCsvDownloadedDesc: (filename: string) => string;
    csvColumns: Array<{ column: string; required: boolean; format: string }>;
  };

  // PI Consent Edit Modal
  consentModal: {
    titleExisting: string;
    titleNew: string;
    subtitleExisting: (date: string, version: string) => string;
    subtitleNew: string;
    sectionPiReg: string;
    piNameLabel: string;
    piEmailLabel: string;
    piEmailHint: string;
    departmentLabel: string;
    sectionConsent: string;
    consent1Title: string;
    consent1Body: string;
    consent2Title: string;
    consent2Body: string;
    consent3Title: string;
    consent3Body: string;
    saveRegistration: string;
    confirmEnable: string;
    errPiName: string;
    errPiEmail: string;
    errAllConsents: string;
  };

  // App Toasts
  toasts: {
    syncProjectsError: string;
    syncProjectsErrorDesc: string;
    readyRegisterAnother: string;
    signedOut: string;
    signedOutDesc: string;
    signOutFailed: string;
    tryAgain: string;
    workspaceCreated: string;
    welcome: (name: string) => string;
    piUpdated: string;
    savedFor: (name: string) => string;
    piUpdateFailed: string;
    projectUpdated: string;
    projectAdded: string;
    projectSaveFailed: string;
    projectSaveFailedDesc: string;
    projectRemoved: string;
    projectDeleteFailed: string;
    reminderUpdateFailed: string;
    reminderResetFailed: string;
    loadSamplesFailed: string;
    csvMerged: string;
    csvMergedDesc: (count: number) => string;
    csvMergeFailed: string;
    loadedSamples: string;
    emptyCsvDownloaded: string;
    emptyCsvDownloadedDesc: (file: string) => string;
    csvBackupDownloaded: string;
  };

  // Admin PI Account Provisioning Modal
  adminModal: {
    title: string;
    subtitle: string;
    formTitle: string;
    piNameLabel: string;
    piNamePlaceholder: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    passwordLabel: string;
    generatePassword: string;
    contactEmailLabel: string;
    institutionLabel: string;
    createBtn: string;
    creatingBtn: string;
    createdBannerTitle: string;
    createdBannerNote: string;
    loginUrlLabel: string;
    usernameValueLabel: string;
    passwordValueLabel: string;
    copyCredentials: string;
    copied: string;
    dismissCredentials: string;
    listTitle: (count: number) => string;
    listEmpty: string;
    listLoading: string;
    listNote: string;
    removeLogAria: string;
    toastCreatedTitle: string;
    toastCreatedDesc: (username: string) => string;
    toastCopied: string;
    toastRemoved: string;
  };

  // Error Boundary
  errorBoundary: {
    title: string;
    body: string;
    reload: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    appTitle: 'IRB Project Overview',
    cancel: 'Cancel',
    close: 'Close',
    done: 'Done',
    save: 'Save',
    edit: 'Edit',
    delete: 'Delete',
    optional: '(optional)',
    required: 'Required',
    notApplicable: 'Not applicable',
    unassigned: 'Unassigned',

    statusLabels: {
      'Approved / Active': 'Approved / Active',
      'Under Review': 'Under Review',
      Amending: 'Amending',
      Preparation: 'Preparation',
      Withdrawal: 'Withdrawal',
      Terminate: 'Terminate',
    },
    roleLabels: {
      PI: 'PI',
      'Co-PI': 'Co-PI',
    },
    roleShortLabels: {
      PI: 'PI',
      'Co-PI': 'Co-PI',
    },
    milestoneShortLabels: {
      '6m': '6 M',
      '3m': '3 M',
      '2m': '2 M',
      '1_5m': '1.5 M',
      '1m': '1 M',
      '4w': '4 W',
      '3w': '3 W',
      '2w': '2 W',
      '1w': '1 W',
    },
    milestoneCompactLabels: {
      '6m': '6M',
      '3m': '3M',
      '2m': '2M',
      '1_5m': '1.5M',
      '1m': '1M',
      '4w': '4W',
      '3w': '3W',
      '2w': '2W',
      '1w': '1W',
    },
    milestoneFullLabels: {
      '6m': '6 Month',
      '3m': '3 Month',
      '2m': '2 Month',
      '1_5m': '1.5 Month (6 Weeks)',
      '1m': '1 Month',
      '4w': '4 Weeks',
      '3w': '3 Weeks',
      '2w': '2 Weeks',
      '1w': '1 Week',
    },

    portal: {
      heading: 'Principal Investigator Portal',
      headingPending: 'Complete PI Registration & Consent',
      subtitle:
        'Track IRB submissions, monitor approval and expiration timelines, and send monthly (6M–1M) and weekly (4W–1W) renewal reminders to your research team in one private workspace.',
      step1Title: '1. Sign In',
      step1Sub: 'Google or password',
      step2Title: '2. Consent Once',
      step2Sub: 'New PIs only',
      step3Title: '3. Private Hub',
      step3Sub: 'Only you see yours',
      badgeIsolated: 'Isolated per PI',
      badgeAlerts: 'Period Alerts',
      badgeBackup: 'CSV Export & Import',
      signInWithGoogle: 'Continue with Google',
      openingGoogle: 'Opening Google Sign-In...',
      dividerOrPassword: 'Or sign in / register with username & password',
      tabSignIn: 'Sign In',
      tabRegister: 'Register',
      identifierLabel: 'Username or Email',
      identifierPlaceholder: 'e.g., dr.chen or chen@hospital.org.tw',
      identifierHint: '3–40 chars (letters, numbers, . _ -) or institutional email',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter your password',
      newPasswordPlaceholder: 'At least 8 characters',
      confirmPasswordLabel: 'Confirm Password',
      confirmPasswordPlaceholder: 'Re-enter password',
      signInWithPasswordBtn: 'Sign In',
      signingIn: 'Signing in...',
      registerWithPasswordBtn: 'Create Account',
      registering: 'Creating account...',
      forgotPassword: 'Forgot password?',
      resetSentSuccess:
        'Password reset email sent. Please check your inbox and spam folder.',
      errPasswordRequired: 'Please enter your password.',
      errPasswordTooShort: 'Password must be at least 8 characters long.',
      errPasswordMismatch: 'Passwords do not match.',
      showPasswordAria: 'Show password',
      hidePasswordAria: 'Hide password',
      signedInAsPrefix: 'Signed in as ',
      signedInAsSuffix:
        '. Complete your PI details and consent below to initialize your private workspace.',
      switchAccount: 'Switch Account',
      section1Details: '1. Principal Investigator Details',
      piFullName: 'PI Full Name',
      piFullNamePlaceholder: 'e.g., Prof. Alice Smith',
      piEmail: 'Institutional Email',
      piEmailHint: '(optional, for CC)',
      piEmailPlaceholder: 'alice@university.edu',
      institution: 'Department / Research Group',
      institutionPlaceholder: 'e.g., Department of Clinical & Translational Sciences',
      section2Consent: '2. Informed Consent for IRB Information Tracking',
      consent1Title: 'IRB Protocol Metadata:',
      consent1Body:
        'I consent to provide administrative IRB protocol details (titles, IDs, PI/Co-PI roles, status, expiration dates, and assistant contacts) for private portfolio tracking.',
      consent2Title: 'Monthly (6M–1M) & Weekly (4W–1W) Renewal Alerts:',
      consent2Body:
        'I authorize tracking renewal timelines and preparing advance reminder emails for study assistants.',
      consent3Title: 'Private Cloud Isolation & Non-PHI Boundary:',
      consent3Body:
        'I understand my IRB records are strictly isolated to my account and I will not store patient/participant health information (PHI) here.',
      startingPortfolio: 'Starting portfolio:',
      emptyWorkspace: 'Empty workspace (recommended)',
      includeSamples: 'Include 6 sample protocols',
      creatingWorkspace: 'Creating Private PI Workspace...',
      confirmAndOpen: 'Confirm Consent & Open My Workspace',
      footerSecurity:
        'Per-PI access isolation enforced by Cloud Firestore security rules',
      errPiNameRequired: 'Please enter the Principal Investigator full name.',
      errInvalidEmail: 'Please enter a valid institutional email address.',
      errAllConsentsRequired:
        'Please confirm all three IRB tracking consent statements before continuing.',
    },

    loadingWorkspace: 'Loading private PI workspace...',
    loadingPortfolio: 'Loading your private IRB portfolio...',
    header: {
      piPrefix: 'PI:',
      registeredPrefix: 'Today',
      adminUsers: 'Manage PIs',
      backupAndCsv: 'Backup & CSV',
      newProject: 'New IRB Project',
      signOut: 'Sign Out',
      signOutTitle: 'Sign out to switch PI accounts',
    },

    summary: {
      ariaLabel: 'IRB Portfolio Summary',
      activeApproved: 'Active / Approved',
      expiring60: 'Expiring < 60 Days',
      expiring30: 'Expiring < 30 Days',
      overdue: 'Overdue',
      underReview: 'Under Review',
      inPreparation: 'In Preparation',
    },

    toolbar: {
      allProjects: 'All Projects',
      allStatuses: 'All Statuses',
      allRoles: 'All Roles',
      allResponsible: 'All Assistants',
      allCategories: 'All Categories',
      filterByStatusAria: 'Filter by status',
      filterByRoleAria: 'Filter by role',
      filterByResponsibleAria: 'Filter by assistant',
      filterByCategoryAria: 'Filter by category',
      searchPlaceholder: 'Search project, ID, category, assistant, or professor...',
      searchAria: 'Search IRB projects',
    },

    table: {
      colProjectNameAndId: { main: 'PROJECT NAME', connector: 'and', idPart: 'ID' },
      colCategory: 'Category',
      colStatus: 'Status',
      colResponsible: 'Assistant',
      colProfessor: 'Professor',
      colPiRole: 'Role',
      colExpiration: 'Expiration',
      colReminders: 'Automated Reminders',
      colActions: 'Actions',
      toggleSortTitle: 'Toggle expiration date sort order',
      emptyFilteredTitle: 'No IRB projects match the current filter',
      emptyInitialTitle: 'No IRB projects recorded yet',
      emptyFilteredBody:
        'Adjust your status selection, role filter, or search query to see other protocols.',
      emptyInitialBody:
        'Add your first IRB protocol to start tracking approval status, expiration dates, and monthly (6M–1M) / weekly (4W–1W) renewal reminders.',
      resetFilters: 'Reset Filters',
      daysOverdue: (days) => `${days} days overdue`,
      expiresToday: 'Expires today',
      daysRemaining: (days) => `${days} days remaining`,
      sent: 'Sent',
      remindToSend: 'Remind to Send',
      upcoming: 'Upcoming',
      sentTooltipWithDate: (date) => `Sent on ${date} — click to view or resend`,
      sentTooltipNoDate: 'Sent — click to view or resend',
      dueTooltip: (m) => `${m} due — click to send reminder`,
      upcomingTooltipWithDate: (date) => `Due on ${date} — click to send early`,
      upcomingTooltipNoDate: 'Not due yet — click to send early',
      legendSent: 'Sent',
      legendDue: 'Due — click to send',
      legendUpcoming: 'Upcoming (click to send early)',
      noReminderDueYet: 'No reminder due yet',
      send6MEarly: 'Send 6 M early',
      editProjectTitle: 'Edit project',
      editProjectAria: (title) => `Edit ${title}`,
    },

    footer: {
      showing: (shown, total) => `Showing ${shown} of ${total} projects`,
      registerAnotherPI: 'Register Another PI',
      piProfileConsent: 'PI Profile & Consent',
      emptyCsvTemplate: 'Empty CSV Template',
      exportCsv: 'Export CSV',
      driveAndImportBackup: 'CSV Backup & Import',
    },

    projectForm: {
      editTitle: 'Edit IRB Project',
      newTitle: 'New IRB Project',
      editSubtitle:
        'Update protocol details, IRB stage, expiration timeline, or reminder statuses.',
      newSubtitle:
        'Add a research protocol to track IRB approval and renewal deadlines.',
      projectName: 'Project Name',
      projectNamePlaceholder:
        'Enter the full IRB protocol title (e.g., Pediatric Nutrition Analysis Across Outpatient Clinics)...',
      protocolId: 'Protocol ID',
      projectCategory: 'Category',
      categoryPlaceholder: 'Select category...',
      addCategoryBtn: '+ Add category',
      newCategoryPlaceholder: 'e.g., Clinical Trial or Genetic Study',
      confirmAddCategory: 'Add',
      addingCategory: 'Adding...',
      manageCustomCategories: 'Added categories:',
      removeCategoryAria: 'Remove custom category',
      errCategoryEmpty: 'Please enter a category name.',
      errCategoryExists: 'This category is already in the list.',
      errCategorySaveFailed: 'Could not save category. Please try again.',
      irbStatus: 'IRB Status',
      addStatusBtn: '+ Add',
      newStatusPlaceholder: 'e.g., Suspended, Closed, or Continuing Review',
      confirmAddStatus: 'Add',
      addingStatus: 'Adding...',
      manageCustomStatuses: 'Added statuses:',
      removeStatusAria: 'Remove custom status',
      errStatusEmpty: 'Please enter an IRB status name.',
      errStatusExists: 'This IRB status is already in the list.',
      errStatusSaveFailed: 'Could not save status. Please try again.',
      piRoleOnProject: 'Role',
      responsiblePerson: 'Assistant',
      responsiblePlaceholder: 'e.g., Alice Smith',
      autoFillFromEmail: 'Auto-fill from email',
      responsibleEmail: 'Assistant Email (for Reminders)',
      professorName: 'Professor Name',
      professorPlaceholder: 'e.g., Prof. David Chen',
      professorEmail: "Professor's Email",
      professorEmailPlaceholder: 'prof.chen@university.edu',
      expirationDate: 'Expiration Date',
      approvalDate: 'Approval / Submission Date',
      notes: 'IRB Decision & Renewal Notes',
      notesPlaceholder:
        'Add IRB decision timeline details, amendment notes, or submission requirements...',
      reminderStatusTitle: 'Reminder Delivery Status (6M–1M / 4W–1W)',
      reminderStatusHint:
        'Toggle manually if a reminder was sent outside the app or needs to be reset.',
      sentOn: (date) => `Sent ${date}`,
      markedSent: 'Marked sent',
      notSent: 'Not sent',
      deleteProject: 'Delete Project',
      confirmDeletePrompt: 'Delete this project?',
      confirmDeleteBtn: 'Confirm Delete',
      saveChanges: 'Save Changes',
      createProject: 'Create Project',
      errTitleRequired: 'Please enter a project title.',
      errResponsibleRequired: 'Please enter the name of the assistant.',
      errInvalidRespEmail:
        'Please enter a valid email address for the assistant.',
      errInvalidProfEmail:
        'Please enter a valid email address for the professor.',
      errExpirationRequired:
        'Approved / Active projects require an IRB Expiration Date to calculate 6M–1M and 4W–1W renewal reminders.',
    },

    reminderModal: {
      titleSent: (m) => `${m} Reminder Sent`,
      titleSend: (m) => `Send ${m} IRB Reminder`,
      metaRole: 'Role:',
      metaExpires: 'Expires',
      alreadySentPrefix: 'Marked',
      sentStatusBold: 'Sent',
      onDate: (date) => `on ${date}`,
      toRecipient: (email) => `to ${email}`,
      alreadySentSuffix: '. You can resend or reset its status.',
      markAsUnsent: 'Mark as Unsent',
      draftOpenedPrefix: 'Draft opened in',
      gmailName: 'Gmail',
      mailAppName: 'your mail app',
      lineName: 'LINE',
      draftOpenedSuffix:
        '. Once you press Send there, click Mark as Sent to record it on the dashboard.',
      markAsSent: 'Mark as Sent',
      updateSentTime: 'Update Sent Time',
      toLabel: 'To (Assistant)',
      ccLabel: 'CC',
      ccHint: '(optional, e.g., PI)',
      subjectLabel: 'Subject',
      bodyLabel: 'Email Body',
      openInMailApp: 'Open in Mail App',
      copyEmail: 'Copy Email',
      copied: 'Copied',
      shareToLine: 'Share to LINE',
      openInGmail: 'Open in Gmail',
      errValidRecipient: 'Please enter a valid recipient email address.',
      errValidCc: 'Please enter valid comma-separated CC email addresses.',
      errSubjectRequired: 'Please enter an email subject.',
      errBodyRequired: 'Please enter a reminder message body.',
      errClipboardFailed:
        'Clipboard copy failed. Please select and copy the message manually.',
      toastGmailOpenedTitle: 'Draft opened in Gmail',
      toastGmailOpenedDesc:
        'Press Send in Gmail, then click "Mark as Sent" to update the dashboard.',
      toastMailAppOpenedTitle: 'Draft opened in your mail app',
      toastMailAppOpenedDesc:
        'Press Send in Outlook or Apple Mail, then click "Mark as Sent" to update the dashboard.',
      toastLineOpenedTitle: 'LINE share opened & message copied',
      toastLineOpenedDesc:
        'Send via LINE Share (or press Ctrl+V directly in your Windows/Mac LINE app), then click "Mark as Sent" to update the dashboard.',
      toastCopied: 'Reminder email copied to clipboard',
      toastMarkedSentTitle: (m) => `${m} reminder marked as Sent`,
      toastMarkedSentDesc: (title) => `Recorded for ${title}.`,
      toastResetTitle: (m) => `${m} reminder reset to unsent`,
    },

    syncModal: {
      title: 'Backups & Workspace Data',
      subtitle:
        'Your IRB protocols are automatically backed up daily in your private cloud workspace, and you can export or import CSV files anytime.',
      autoBackupSectionTitle: 'Automatic Daily Cloud Snapshots',
      autoBackupSectionDesc: (maxCount) =>
        `Automatically saves up to 1 snapshot per day when your projects change, keeping the latest ${maxCount} days and auto-removing older snapshots. Snapshots are download-only—to recover old data, download its CSV, review it, and import it below.`,
      autoBackupStoredCount: (count, maxCount) => `${count} / ${maxCount} snapshots stored`,
      backUpNow: 'Back Up Now',
      backingUp: 'Backing up...',
      refreshSnapshots: 'Refresh',
      snapshotsLoading: 'Loading saved snapshots...',
      snapshotsEmpty:
        'No cloud snapshots yet. Click "Back Up Now" or make any project update to save today’s snapshot.',
      snapshotsEmptyNoProjects:
        'Add at least one IRB project to enable automatic daily cloud snapshots.',
      snapshotProjectsCount: (count) => `${count} project${count === 1 ? '' : 's'}`,
      snapshotLatestTag: 'Latest',
      snapshotDownloadCsv: 'Download CSV',
      toastBackupSaved: 'Cloud snapshot saved',
      toastBackupSavedDesc: (date, count) =>
        `Saved ${count} project(s) to daily snapshot ${date}.`,
      toastBackupUpToDate: 'Backup already up to date',
      toastBackupUpToDateDesc:
        'No changes detected since your latest cloud snapshot.',
      toastBackupEmpty: 'Add at least one project before creating a snapshot.',
      toastBackupFailed: 'Could not save cloud snapshot',
      toastSnapshotCsvDownloaded: 'Snapshot CSV downloaded',
      csvSectionTitle: 'CSV Export & Import Backup',
      csvSectionDesc:
        'Download all protocols, categories, expiration dates, and monthly (6M–1M) / weekly (4W–1W) reminder statuses as a spreadsheet-ready CSV file, or import a CSV backup.',
      exportCsv: (count) => `Export CSV (${count})`,
      downloadEmptyCsv: 'Download Empty CSV Template',
      importCsv: 'Import CSV File',
      csvRefSummary: 'CSV Column Reference (30 columns for empty database template)',
      csvRefColHeader: 'Column Header',
      csvRefColRequired: 'Required',
      csvRefColFormat: 'Expected Format / Values',
      csvParsed: (count, filename) => `Parsed ${count} project(s) from ${filename}`,
      mergeExisting: (count) => `Merge into Existing (${count})`,
      dismiss: 'Dismiss',
      workspaceSectionTitle: 'Private PI Workspace Data',
      workspaceSectionDesc: (count) =>
        `Currently storing ${count} isolated IRB protocol(s) under your PI account. Other PIs cannot view these records.`,
      samplesOnlyWhenEmpty:
        'Your workspace already has saved projects. Sample protocols can only be loaded into an empty workspace, and bulk deletion is disabled—to remove projects, open each project’s Edit dialog and delete them one by one.',
      restoreSamplesTitle: 'Load default example IRB projects?',
      restoreSamplesDesc:
        'This adds 6 example protocols spanning Approved, Under Review, and Preparation stages into your empty workspace.',
      confirmLoadExamples: 'Confirm Load Examples',
      loadSampleProtocols: 'Load Sample Protocols',
      toastCsvDownloaded: 'CSV backup downloaded',
      toastCsvTooLarge: 'CSV file is too large',
      toastCsvTooLargeDesc: 'Please select a CSV file smaller than 5 MB.',
      toastCsvReadError: 'Could not read CSV file',
      toastEmptyCsvDownloaded: 'Empty CSV template downloaded',
      toastEmptyCsvDownloadedDesc: (filename) =>
        `${filename} — ready to fill in Excel or Google Sheets.`,
      csvColumns: [
        { column: 'protocolCode', required: false, format: 'e.g. PRJ-0001 (auto-generated if blank)' },
        { column: 'title', required: true, format: 'Project name / study title' },
        { column: 'projectCategory', required: false, format: '觀察性研究 | 新醫療器材 | 其他 (or custom)' },
        { column: 'status', required: false, format: 'Approved / Active | Under Review | Amending | Preparation | Withdrawal | Terminate (or custom)' },
        { column: 'piRole', required: false, format: 'PI | Co-PI' },
        { column: 'responsibleName', required: false, format: 'Assistant name' },
        { column: 'responsibleEmail', required: false, format: 'Assistant email for 6M–1M and 4W–1W reminders' },
        { column: 'professorName', required: false, format: 'Supervising professor name (optional)' },
        { column: 'professorEmail', required: false, format: "Professor's email (optional)" },
        { column: 'expirationDate', required: false, format: 'YYYY-MM-DD (blank if not approved yet)' },
        { column: 'approvalDate', required: false, format: 'YYYY-MM-DD (optional)' },
        { column: 'notes', required: false, format: 'IRB decision timeline or remarks' },
        { column: 'reminder6mSent … 1m / 4w … 1w', required: false, format: 'true | false (defaults to false)' },
        { column: 'reminder6mSentAt … 1m / 4w … 1w', required: false, format: 'ISO timestamp or blank' },
      ],
    },

    consentModal: {
      titleExisting: 'PI Registration & IRB Tracking Consent',
      titleNew: 'Enable IRB Project Tracking',
      subtitleExisting: (date, version) =>
        `Active consent recorded on ${date} (v${version}).`,
      subtitleNew:
        'Before registering your projects, please confirm Principal Investigator details and consent to provide IRB protocol tracking information.',
      sectionPiReg: 'Principal Investigator Registration',
      piNameLabel: 'Principal Investigator Name',
      piEmailLabel: 'PI Institutional Email',
      piEmailHint: '(optional, used for CC)',
      departmentLabel: 'Department / Research Group',
      sectionConsent: 'Informed Consent for IRB Information Tracking',
      consent1Title: '1. IRB Protocol Metadata Registration',
      consent1Body:
        'I agree to provide administrative IRB tracking details—including protocol IDs, project titles, PI/Co-PI role, approval status, expiration dates, and study assistant contacts—for portfolio oversight.',
      consent2Title: '2. Monthly (6M–1M) & Weekly (4W–1W) Renewal Notifications',
      consent2Body:
        'I consent to tracking advance monthly (6M–1M) and weekly (4W–1W) renewal milestones and preparing reminder emails for study assistants.',
      consent3Title: '3. Private Cloud Storage, Backup & Non-PHI Boundary',
      consent3Body:
        'I understand that records are stored privately under my PI account (and exported to CSV at my request), and I will not enter identifiable participant or patient health information (PHI) into this administrative tracker.',
      saveRegistration: 'Save Registration',
      confirmEnable: 'Confirm Consent & Enable IRB Tracking',
      errPiName: 'Please enter the Principal Investigator name.',
      errPiEmail: 'Please enter a valid PI email address.',
      errAllConsents:
        'Please review and confirm all three consent statements to enable IRB tracking.',
    },

    toasts: {
      syncProjectsError: 'Could not sync IRB projects',
      syncProjectsErrorDesc: 'Please verify your connection and try refreshing.',
      readyRegisterAnother: 'Ready to register another PI',
      signedOut: 'Signed out',
      signedOutDesc:
        'Sign in with another Google account to open or register a separate workspace.',
      signOutFailed: 'Sign-out failed',
      tryAgain: 'Please try again.',
      workspaceCreated: 'Private PI workspace created',
      welcome: (name) => `Welcome, ${name}.`,
      piUpdated: 'PI registration updated',
      savedFor: (name) => `Saved for ${name}.`,
      piUpdateFailed: 'Could not update PI profile',
      projectUpdated: 'Project updated',
      projectAdded: 'IRB project added',
      projectSaveFailed: 'Could not save project',
      projectSaveFailedDesc: 'Please check your inputs and try again.',
      projectRemoved: 'Project removed',
      projectDeleteFailed: 'Could not delete project',
      reminderUpdateFailed: 'Could not update reminder status',
      reminderResetFailed: 'Could not reset reminder status',
      loadSamplesFailed: 'Could not load sample protocols',
      csvMerged: 'CSV records merged',
      csvMergedDesc: (count) =>
        `Merged ${count} project(s) into your private IRB portfolio.`,
      csvMergeFailed: 'Could not merge CSV projects',
      loadedSamples: 'Loaded 6 example IRB protocols into your workspace',
      emptyCsvDownloaded: 'Empty CSV template downloaded',
      emptyCsvDownloadedDesc: (file) => `${file} — ready to fill and import.`,
      csvBackupDownloaded: 'CSV backup downloaded',
    },

    adminModal: {
      title: 'Create PI Accounts (Admin)',
      subtitle:
        'Provision username/password logins for Principal Investigators without signing out. Each PI confirms their own consent once on first sign-in.',
      formTitle: 'New PI Account',
      piNameLabel: 'PI Full Name',
      piNamePlaceholder: 'e.g., Dr. Mei-Ling Wang',
      usernameLabel: 'Username or Email',
      usernamePlaceholder: 'e.g., dr.wang or wang@hospital.org.tw',
      passwordLabel: 'Temporary Password',
      generatePassword: 'Generate',
      contactEmailLabel: 'Institutional Email',
      institutionLabel: 'Department / Research Group',
      createBtn: 'Create PI Account',
      creatingBtn: 'Creating Account...',
      createdBannerTitle: 'Account created — share these credentials securely',
      createdBannerNote:
        'This password is shown only once and is never saved to the database.',
      loginUrlLabel: 'App URL:',
      usernameValueLabel: 'Username:',
      passwordValueLabel: 'Password:',
      copyCredentials: 'Copy Credentials',
      copied: 'Copied',
      dismissCredentials: 'Hide',
      listTitle: (count) => `Admin-Created Accounts (${count})`,
      listEmpty: 'No PI accounts created from this panel yet.',
      listLoading: 'Loading created accounts...',
      listNote:
        'Removing a row only clears this log; to disable a login or reset a password, manage it in Firebase Console → Authentication.',
      removeLogAria: 'Remove from log',
      toastCreatedTitle: 'PI account created',
      toastCreatedDesc: (username) =>
        `${username} can now sign in with their username and password.`,
      toastCopied: 'Login credentials copied to clipboard',
      toastRemoved: 'Directory entry removed',
    },

    errorBoundary: {
      title: 'Something went wrong',
      body: 'The IRB workspace encountered an unexpected error. Reloading usually resolves temporary session or connection issues.',
      reload: 'Reload Application',
    },
  },

  // Authentic Taiwanese Traditional Chinese (繁體中文 - 台灣慣用語)
  'zh-TW': {
    appTitle: 'IRB 計畫總覽',
    cancel: '取消',
    close: '關閉',
    done: '完成',
    save: '儲存',
    edit: '編輯',
    delete: '刪除',
    optional: '（選填）',
    required: '必填',
    notApplicable: '不適用',
    unassigned: '未指派',

    statusLabels: {
      'Approved / Active': '已核准／執行中',
      'Under Review': '審查中',
      Amending: '修正中',
      Preparation: '準備送審',
      Withdrawal: '撤案',
      Terminate: '結案',
    },
    roleLabels: {
      PI: '計畫主持人 (PI)',
      'Co-PI': '協同主持人 (Co-PI)',
    },
    roleShortLabels: {
      PI: '主持人',
      'Co-PI': '協同主持人',
    },
    milestoneShortLabels: {
      '6m': '6 個月',
      '3m': '3 個月',
      '2m': '2 個月',
      '1_5m': '1.5 個月',
      '1m': '1 個月',
      '4w': '4 週',
      '3w': '3 週',
      '2w': '2 週',
      '1w': '1 週',
    },
    milestoneCompactLabels: {
      '6m': '6月',
      '3m': '3月',
      '2m': '2月',
      '1_5m': '1.5月',
      '1m': '1月',
      '4w': '4週',
      '3w': '3週',
      '2w': '2週',
      '1w': '1週',
    },
    milestoneFullLabels: {
      '6m': '6 個月前',
      '3m': '3 個月前',
      '2m': '2 個月前',
      '1_5m': '1.5 個月前（6 週）',
      '1m': '1 個月前',
      '4w': '4 週前',
      '3w': '3 週前',
      '2w': '2 週前',
      '1w': '1 週前',
    },

    portal: {
      heading: '計畫主持人登入入口',
      headingPending: '完成計畫主持人註冊與同意書',
      subtitle:
        '在專屬的私密空間中集中追蹤 IRB 送審進度、掌握核准與有效期限，並於到期前 6～1 個月及 4～1 週提醒研究團隊辦理續審。',
      step1Title: '1. 登入帳號',
      step1Sub: 'Google 或帳號密碼',
      step2Title: '2. 確認同意書',
      step2Sub: '僅首次使用填寫',
      step3Title: '3. 專屬工作區',
      step3Sub: '僅限本人檢視',
      badgeIsolated: '各主持人資料獨立隔離',
      badgeAlerts: '定期提醒',
      badgeBackup: 'CSV 匯出與匯入備份',
      signInWithGoogle: '使用 Google 帳號繼續',
      openingGoogle: '正在開啟 Google 登入視窗...',
      dividerOrPassword: '或使用帳號密碼登入／註冊',
      tabSignIn: '帳號登入',
      tabRegister: '註冊新帳號',
      identifierLabel: '帳號或電子信箱',
      identifierPlaceholder: '例如：dr.chen 或 chen@hospital.org.tw',
      identifierHint: '3–40 字元（英數字、. _ -）或機構電子信箱',
      passwordLabel: '密碼',
      passwordPlaceholder: '請輸入密碼',
      newPasswordPlaceholder: '至少 8 個字元',
      confirmPasswordLabel: '確認密碼',
      confirmPasswordPlaceholder: '請再次輸入密碼',
      signInWithPasswordBtn: '登入',
      signingIn: '登入中...',
      registerWithPasswordBtn: '建立帳號',
      registering: '建立帳號中...',
      forgotPassword: '忘記密碼？',
      resetSentSuccess: '已寄出密碼重設信，請至信箱（含垃圾郵件匣）查收。',
      errPasswordRequired: '請輸入密碼。',
      errPasswordTooShort: '密碼至少須 8 個字元。',
      errPasswordMismatch: '兩次輸入的密碼不一致。',
      showPasswordAria: '顯示密碼',
      hidePasswordAria: '隱藏密碼',
      signedInAsPrefix: '已使用 ',
      signedInAsSuffix: ' 登入。請填寫以下計畫主持人基本資料並確認同意事項，以啟用您的專屬工作區。',
      switchAccount: '切換帳號',
      section1Details: '1. 計畫主持人基本資料',
      piFullName: '計畫主持人姓名',
      piFullNamePlaceholder: '例如：陳光華 醫師／教授',
      piEmail: '機構電子信箱',
      piEmailHint: '（選填，寄信時自動帶入副本 CC）',
      piEmailPlaceholder: 'pi@hospital.org.tw',
      institution: '科部／研究團隊',
      institutionPlaceholder: '例如：臨床醫學研究部',
      section2Consent: '2. IRB 計畫追蹤資訊提供同意書',
      consent1Title: 'IRB 計畫行政資訊登錄：',
      consent1Body:
        '本人同意於此私密工作區登錄研究計畫之 IRB 行政追蹤資訊（含計畫名稱、計畫編號、主持人／協同主持人角色、審查狀態、有效期限及助理聯絡資訊）。',
      consent2Title: '6～1 個月與 4～1 週續審提醒：',
      consent2Body:
        '本人同意系統依有效期限追蹤續審時程，並協助擬定提醒信件通知計畫助理。',
      consent3Title: '雲端資料隔離與非個人病歷資訊聲明：',
      consent3Body:
        '本人瞭解所有 IRB 紀錄均獨立儲存於個人專屬帳號中，其他主持人無法存取，且不會於本系統輸入任何可辨識之受試者或病人隱私資訊（PHI）。',
      startingPortfolio: '初始計畫清單：',
      emptyWorkspace: '空白工作區（建議）',
      includeSamples: '載入 6 筆範例計畫',
      creatingWorkspace: '正在建立專屬工作區...',
      confirmAndOpen: '確認同意並進入我的工作區',
      footerSecurity: '每位計畫主持人的資料權限皆由雲端資料庫安全規則嚴格隔離',
      errPiNameRequired: '請輸入計畫主持人姓名。',
      errInvalidEmail: '請輸入有效的電子信箱格式。',
      errAllConsentsRequired: '請勾選並確認上述三項 IRB 追蹤同意聲明後再繼續。',
    },

    loadingWorkspace: '正在載入計畫主持人專屬工作區...',
    loadingPortfolio: '正在載入您的 IRB 計畫清單...',
    header: {
      piPrefix: '計畫主持人：',
      registeredPrefix: '今日日期',
      adminUsers: '管理帳號',
      backupAndCsv: '備份與 CSV',
      newProject: '新增 IRB 計畫',
      signOut: '登出',
      signOutTitle: '登出並切換計畫主持人帳號',
    },

    summary: {
      ariaLabel: 'IRB 計畫狀態總覽',
      activeApproved: '已核准／執行中',
      expiring60: '60 天內到期',
      expiring30: '30 天內到期',
      overdue: '已逾期',
      underReview: '審查中',
      inPreparation: '準備送審',
    },

    toolbar: {
      allProjects: '全部計畫',
      allStatuses: '全部狀態',
      allRoles: '全部角色',
      allResponsible: '全部助理',
      allCategories: '全部計畫類別',
      filterByStatusAria: '依狀態篩選',
      filterByRoleAria: '依角色篩選',
      filterByResponsibleAria: '依助理篩選',
      filterByCategoryAria: '依計畫類別篩選',
      searchPlaceholder: '搜尋計畫名稱、編號、類別、助理或管理博士...',
      searchAria: '搜尋 IRB 計畫',
    },

    table: {
      colProjectNameAndId: { main: '計畫名稱與編號' },
      colCategory: '計畫類別',
      colStatus: '狀態',
      colResponsible: '助理',
      colProfessor: '管理博士',
      colPiRole: '角色',
      colExpiration: '到期日',
      colReminders: '續審提醒',
      colActions: '操作',
      toggleSortTitle: '切換到期日排序方向',
      emptyFilteredTitle: '沒有符合目前篩選條件的 IRB 計畫',
      emptyInitialTitle: '尚未登錄任何 IRB 計畫',
      emptyFilteredBody:
        '請調整狀態分類、角色、助理或搜尋關鍵字，以檢視其他計畫。',
      emptyInitialBody:
        '新增您的第一筆 IRB 研究計畫，即可開始追蹤審查進度、到期日及 6～1 個月與 4～1 週續審提醒。',
      resetFilters: '重設篩選條件',
      daysOverdue: (days) => `已逾期 ${days} 天`,
      expiresToday: '今日到期',
      daysRemaining: (days) => `剩餘 ${days} 天`,
      sent: '已寄出',
      remindToSend: '提醒寄信',
      upcoming: '尚未到期',
      sentTooltipWithDate: (date) => `已於 ${date} 寄出 — 點擊檢視或重寄`,
      sentTooltipNoDate: '已寄出 — 點擊檢視或重寄',
      dueTooltip: (m) => `${m} 待寄送 — 點擊寄送續審提醒`,
      upcomingTooltipWithDate: (date) => `預計提醒日：${date} — 點擊可提前寄信`,
      upcomingTooltipNoDate: '尚未到提醒時間 — 點擊可提前寄信',
      legendSent: '已寄出',
      legendDue: '待寄送（點擊寄信）',
      legendUpcoming: '尚未到期（可點擊提前寄信）',
      noReminderDueYet: '尚未到提醒時間',
      send6MEarly: '提前寄送 6 個月提醒',
      editProjectTitle: '編輯計畫',
      editProjectAria: (title) => `編輯 ${title}`,
    },

    footer: {
      showing: (shown, total) => `顯示 ${shown} / 共 ${total} 筆計畫`,
      registerAnotherPI: '註冊另一位主持人',
      piProfileConsent: '主持人資料與同意書',
      emptyCsvTemplate: '下載空白 CSV 範本',
      exportCsv: '匯出 CSV',
      driveAndImportBackup: 'CSV 備份與匯入',
    },

    projectForm: {
      editTitle: '編輯 IRB 計畫',
      newTitle: '新增 IRB 計畫',
      editSubtitle: '更新計畫內容、審查階段、有效期限或續審提醒紀錄。',
      newSubtitle: '登錄一筆新的研究計畫，以追蹤 IRB 核准與續審期限。',
      projectName: '計畫名稱',
      projectNamePlaceholder:
        '請輸入完整 IRB 研究計畫名稱（例如：多模態心臟衰竭風險分層物聯網監測系統之開發與驗證）...',
      protocolId: '計畫編號 (IRB 案號)',
      projectCategory: '計畫類別',
      categoryPlaceholder: '請選擇計畫類別...',
      addCategoryBtn: '+ 新增類別',
      newCategoryPlaceholder: '例如：新藥臨床試驗、基因研究',
      confirmAddCategory: '新增',
      addingCategory: '新增中...',
      manageCustomCategories: '已新增自訂類別：',
      removeCategoryAria: '移除自訂類別',
      errCategoryEmpty: '請輸入計畫類別名稱。',
      errCategoryExists: '此計畫類別已存在於清單中。',
      errCategorySaveFailed: '無法儲存新類別，請再試一次。',
      irbStatus: 'IRB 審查狀態',
      addStatusBtn: '+ 新增',
      newStatusPlaceholder: '例如：結案審查中、已結案、補件中',
      confirmAddStatus: '新增',
      addingStatus: '新增中...',
      manageCustomStatuses: '已新增自訂狀態：',
      removeStatusAria: '移除自訂狀態',
      errStatusEmpty: '請輸入 IRB 審查狀態名稱。',
      errStatusExists: '此審查狀態已存在於清單中。',
      errStatusSaveFailed: '無法儲存新狀態，請再試一次。',
      piRoleOnProject: '角色',
      responsiblePerson: '助理',
      responsiblePlaceholder: '例如：林小華',
      autoFillFromEmail: '依信箱自動帶入姓名',
      responsibleEmail: '助理電子信箱（提醒收件用）',
      professorName: '管理博士姓名',
      professorPlaceholder: '例如：陳大明 博士',
      professorEmail: '管理博士電子信箱',
      professorEmailPlaceholder: 'prof.chen@university.edu.tw',
      expirationDate: '有效期限（到期日）',
      approvalDate: '核准／送審日期',
      notes: 'IRB 審查決議與續審備註',
      notesPlaceholder:
        '可填寫 IRB 核准函規定之期中報告期限、修正案進度或送審注意事項...',
      reminderStatusTitle: '續審提醒寄送紀錄（6～1 個月／4～1 週）',
      reminderStatusHint:
        '若已透過其他管道寄送提醒，或需重新寄送，可於此手動勾選調整。',
      sentOn: (date) => `${date} 已寄出`,
      markedSent: '已標記寄出',
      notSent: '尚未寄出',
      deleteProject: '刪除此計畫',
      confirmDeletePrompt: '確定刪除此筆計畫？',
      confirmDeleteBtn: '確認刪除',
      saveChanges: '儲存變更',
      createProject: '建立計畫',
      errTitleRequired: '請輸入計畫名稱。',
      errResponsibleRequired: '請輸入助理姓名。',
      errInvalidRespEmail: '請輸入有效的助理電子信箱。',
      errInvalidProfEmail: '請輸入有效的管理博士電子信箱。',
      errExpirationRequired:
        '「已核准／執行中」的計畫必須填寫到期日，才能計算 6～1 個月與 4～1 週續審提醒。',
    },

    reminderModal: {
      titleSent: (m) => `${m} 續審提醒已寄出`,
      titleSend: (m) => `寄送 ${m} IRB 續審提醒`,
      metaRole: '角色：',
      metaExpires: '到期日',
      alreadySentPrefix: '已標記為',
      sentStatusBold: '已寄出',
      onDate: (date) => `（${date}）`,
      toRecipient: (email) => `，收件人：${email}`,
      alreadySentSuffix: '。您可重新寄送或重設為未寄出狀態。',
      markAsUnsent: '重設為未寄出',
      draftOpenedPrefix: '已於',
      gmailName: 'Gmail',
      mailAppName: '預設郵件程式',
      lineName: 'LINE',
      draftOpenedSuffix: '開啟訊息草稿。送出後請點擊「標記為已寄出」以更新總覽狀態。',
      markAsSent: '標記為已寄出',
      updateSentTime: '更新寄出時間',
      toLabel: '收件人（助理）',
      ccLabel: '副本 (CC)',
      ccHint: '（選填，例如計畫主持人）',
      subjectLabel: '信件主旨',
      bodyLabel: '信件內容',
      openInMailApp: '以郵件程式開啟',
      copyEmail: '複製信件內容',
      copied: '已複製',
      shareToLine: '分享至 LINE',
      openInGmail: '於 Gmail 開啟',
      errValidRecipient: '請輸入有效的收件人電子信箱。',
      errValidCc: '請輸入有效的副本 (CC) 電子信箱（多筆請以逗號分隔）。',
      errSubjectRequired: '請輸入信件主旨。',
      errBodyRequired: '請輸入信件內容。',
      errClipboardFailed: '無法自動複製，請手動選取文字複製。',
      toastGmailOpenedTitle: '已於 Gmail 開啟草稿',
      toastGmailOpenedDesc: '於 Gmail 按下傳送後，請點選「標記為已寄出」以記錄狀態。',
      toastMailAppOpenedTitle: '已開啟預設郵件程式',
      toastMailAppOpenedDesc:
        '於 Outlook 或 Apple Mail 傳送後，請點選「標記為已寄出」以記錄狀態。',
      toastLineOpenedTitle: '已開啟 LINE 分享並複製提醒訊息',
      toastLineOpenedDesc:
        '可直接於 LINE 網頁選擇群組傳送，或在電腦版 LINE 按 Ctrl+V 貼上傳送，完成後再點選「標記為已寄出」。',
      toastCopied: '已將提醒信件複製到剪貼簿',
      toastMarkedSentTitle: (m) => `${m} 提醒已標記為已寄出`,
      toastMarkedSentDesc: (title) => `已更新計畫：${title}`,
      toastResetTitle: (m) => `${m} 提醒已重設為未寄出`,
    },

    syncModal: {
      title: '自動備份、CSV 與工作區資料',
      subtitle:
        '系統會每日自動於您的專屬雲端建立備份快照，您也可隨時匯出或匯入 CSV 備份檔案。',
      autoBackupSectionTitle: '每日自動雲端備份快照',
      autoBackupSectionDesc: (maxCount) =>
        `計畫資料有異動時，每日自動儲存 1 份快照，最多保留最近 ${maxCount} 天並自動清理較舊紀錄。為避免誤按覆蓋現有資料，快照僅供下載 CSV，如需復原請下載檢視後再透過下方「匯入 CSV 檔案」匯入。`,
      autoBackupStoredCount: (count, maxCount) => `已保存 ${count} / ${maxCount} 份快照`,
      backUpNow: '立即備份',
      backingUp: '備份中...',
      refreshSnapshots: '重新整理',
      snapshotsLoading: '正在載入備份快照...',
      snapshotsEmpty:
        '目前尚無雲端快照。點選「立即備份」或編輯任何計畫，系統即會自動保存今日快照。',
      snapshotsEmptyNoProjects:
        '請先新增至少 1 筆 IRB 計畫，系統將自動啟用每日雲端快照備份。',
      snapshotProjectsCount: (count) => `${count} 筆計畫`,
      snapshotLatestTag: '最新',
      snapshotDownloadCsv: '下載 CSV',
      toastBackupSaved: '已建立雲端備份快照',
      toastBackupSavedDesc: (date, count) =>
        `已將 ${count} 筆計畫儲存至 ${date} 每日快照。`,
      toastBackupUpToDate: '備份已是最新狀態',
      toastBackupUpToDateDesc: '自上次雲端快照後資料無異動，無需重複備份。',
      toastBackupEmpty: '請先新增至少 1 筆計畫後再進行備份。',
      toastBackupFailed: '無法儲存雲端備份快照',
      toastSnapshotCsvDownloaded: '已下載歷史快照 CSV',
      csvSectionTitle: 'CSV 匯出與匯入備份',
      csvSectionDesc:
        '可將所有計畫名稱、計畫類別、到期日及 6～1 個月／4～1 週提醒狀態匯出為 Excel／Google 試算表相容的 CSV 檔案，或匯入既有 CSV 備份。',
      exportCsv: (count) => `匯出 CSV（${count} 筆）`,
      downloadEmptyCsv: '下載空白 CSV 範本',
      importCsv: '匯入 CSV 檔案',
      csvRefSummary: 'CSV 欄位說明（共 30 欄空白資料庫範本參考）',
      csvRefColHeader: '欄位標題',
      csvRefColRequired: '必填與否',
      csvRefColFormat: '格式說明／允許值',
      csvParsed: (count, filename) => `已從 ${filename} 解析出 ${count} 筆計畫`,
      mergeExisting: (count) => `合併至現有清單（${count} 筆）`,
      dismiss: '取消',
      workspaceSectionTitle: '個人專屬工作區資料管理',
      workspaceSectionDesc: (count) =>
        `目前您的主持人帳號下共儲存 ${count} 筆獨立隔離之 IRB 計畫，其他主持人無法檢視。`,
      samplesOnlyWhenEmpty:
        '您的工作區已有計畫資料。範例計畫僅限於空白工作區載入，且系統不允許一次刪除全部資料；如需刪除，請點選個別計畫的「編輯」按鈕逐筆刪除。',
      restoreSamplesTitle: '載入 6 筆預設範例 IRB 計畫？',
      restoreSamplesDesc:
        '此操作會將 6 筆涵蓋已核准、審查中與準備送審階段的範例計畫加入您的空白工作區。',
      confirmLoadExamples: '確認載入範例',
      loadSampleProtocols: '載入範例計畫',
      toastCsvDownloaded: '已下載 CSV 備份檔',
      toastCsvTooLarge: 'CSV 檔案過大',
      toastCsvTooLargeDesc: '請選擇小於 5 MB 的 CSV 檔案。',
      toastCsvReadError: '無法讀取 CSV 檔案',
      toastEmptyCsvDownloaded: '已下載空白 CSV 範本',
      toastEmptyCsvDownloadedDesc: (filename) =>
        `${filename} — 可直接於 Excel 或 Google 試算表填寫後匯入。`,
      csvColumns: [
        { column: 'protocolCode', required: false, format: '例如 PRJ-0001（留空將自動產生）' },
        { column: 'title', required: true, format: '研究計畫名稱' },
        { column: 'projectCategory', required: false, format: '觀察性研究 | 新醫療器材 | 其他（或自訂類別）' },
        { column: 'status', required: false, format: 'Approved / Active | Under Review | Amending | Preparation | Withdrawal | Terminate（或自訂狀態）' },
        { column: 'piRole', required: false, format: 'PI | Co-PI' },
        { column: 'responsibleName', required: false, format: '助理姓名' },
        { column: 'responsibleEmail', required: false, format: '6～1 個月／4～1 週續審提醒信箱' },
        { column: 'professorName', required: false, format: '管理博士姓名（選填）' },
        { column: 'professorEmail', required: false, format: '管理博士電子信箱（選填）' },
        { column: 'expirationDate', required: false, format: 'YYYY-MM-DD（尚未核准可留空）' },
        { column: 'approvalDate', required: false, format: 'YYYY-MM-DD（選填）' },
        { column: 'notes', required: false, format: 'IRB 審查決議或續審備註' },
        { column: 'reminder6mSent … 1m / 4w … 1w', required: false, format: 'true | false（預設為 false）' },
        { column: 'reminder6mSentAt … 1m / 4w … 1w', required: false, format: 'ISO 時間戳記或留空' },
      ],
    },

    consentModal: {
      titleExisting: '計畫主持人資料與 IRB 追蹤同意書',
      titleNew: '啟用 IRB 計畫追蹤',
      subtitleExisting: (date, version) =>
        `同意書已於 ${date} 生效（版本 v${version}）。`,
      subtitleNew:
        '登錄研究計畫前，請先確認計畫主持人資料並同意提供 IRB 追蹤資訊。',
      sectionPiReg: '計畫主持人註冊資訊',
      piNameLabel: '計畫主持人姓名',
      piEmailLabel: '機構電子信箱',
      piEmailHint: '（選填，寄信時自動帶入副本 CC）',
      departmentLabel: '科部／研究團隊',
      sectionConsent: 'IRB 計畫追蹤資訊提供同意書',
      consent1Title: '1. IRB 計畫行政資訊登錄',
      consent1Body:
        '本人同意登錄研究計畫之 IRB 行政追蹤資訊（含計畫編號、計畫名稱、主持人／協同主持人角色、審查狀態、有效期限及助理聯絡資訊），以供整體進度管理。',
      consent2Title: '2. 6～1 個月與 4～1 週續審提醒通知',
      consent2Body:
        '本人同意系統依有效期限追蹤 6～1 個月及 4～1 週續審節點，並協助擬定提醒信件予助理。',
      consent3Title: '3. 專屬雲端儲存、備份與非個人病歷資訊聲明',
      consent3Body:
        '本人瞭解所有紀錄均獨立儲存於個人專屬帳號中（僅於本人操作時匯出 CSV），且不會於本行政管理系統輸入任何可辨識之受試者或病人隱私資訊（PHI）。',
      saveRegistration: '儲存資料',
      confirmEnable: '確認同意並啟用 IRB 追蹤',
      errPiName: '請輸入計畫主持人姓名。',
      errPiEmail: '請輸入有效的電子信箱格式。',
      errAllConsents: '請檢視並勾選上述三項同意聲明以啟用 IRB 追蹤。',
    },

    toasts: {
      syncProjectsError: '無法同步 IRB 計畫清單',
      syncProjectsErrorDesc: '請確認網路連線後重新整理頁面。',
      readyRegisterAnother: '已登出，可註冊另一位主持人',
      signedOut: '已登出',
      signedOutDesc: '請使用其他 Google 帳號登入，即可開啟或註冊獨立工作區。',
      signOutFailed: '登出失敗',
      tryAgain: '請再試一次。',
      workspaceCreated: '已建立專屬主持人工作區',
      welcome: (name) => `歡迎您，${name}。`,
      piUpdated: '已更新計畫主持人資料',
      savedFor: (name) => `已儲存 ${name} 的設定。`,
      piUpdateFailed: '無法更新主持人資料',
      projectUpdated: '已更新計畫',
      projectAdded: '已新增 IRB 計畫',
      projectSaveFailed: '無法儲存計畫',
      projectSaveFailedDesc: '請檢查輸入欄位後再試一次。',
      projectRemoved: '已移除計畫',
      projectDeleteFailed: '無法刪除計畫',
      reminderUpdateFailed: '無法更新提醒狀態',
      reminderResetFailed: '無法重設提醒狀態',
      loadSamplesFailed: '無法載入範例計畫',
      csvMerged: '已合併 CSV 資料',
      csvMergedDesc: (count) => `已將 ${count} 筆計畫合併至您的專屬 IRB 清單。`,
      csvMergeFailed: '無法合併 CSV 計畫資料',
      loadedSamples: '已載入 6 筆範例 IRB 計畫至您的工作區',
      emptyCsvDownloaded: '已下載空白 CSV 範本',
      emptyCsvDownloadedDesc: (file) => `${file} — 填寫完成後即可直接匯入。`,
      csvBackupDownloaded: '已下載 CSV 備份檔',
    },

    adminModal: {
      title: '建立計畫主持人帳號（管理員）',
      subtitle:
        '免登出即可為其他計畫主持人建立帳號與密碼，對方首次登入時將自行確認同意書並進入獨立工作區。',
      formTitle: '新增主持人帳號',
      piNameLabel: '計畫主持人姓名',
      piNamePlaceholder: '例如：王美玲 醫師',
      usernameLabel: '登入帳號或電子信箱',
      usernamePlaceholder: '例如：dr.wang 或 wang@hospital.org.tw',
      passwordLabel: '初始密碼',
      generatePassword: '自動產生',
      contactEmailLabel: '機構電子信箱',
      institutionLabel: '科部／研究團隊',
      createBtn: '建立主持人帳號',
      creatingBtn: '建立中...',
      createdBannerTitle: '帳號建立完成 — 請安全提供以下登入資訊',
      createdBannerNote: '此密碼僅顯示一次，系統不會將密碼儲存於資料庫中。',
      loginUrlLabel: '登入網址：',
      usernameValueLabel: '帳號：',
      passwordValueLabel: '初始密碼：',
      copyCredentials: '複製登入資訊',
      copied: '已複製',
      dismissCredentials: '隱藏',
      listTitle: (count) => `已建立的主持人帳號（${count}）`,
      listEmpty: '尚未透過此介面建立任何主持人帳號。',
      listLoading: '載入帳號紀錄中...',
      listNote:
        '移除項目僅會清除此紀錄清單；若需停用帳號或重設密碼，請至 Firebase Console → Authentication 操作。',
      removeLogAria: '從清單移除',
      toastCreatedTitle: '已建立主持人帳號',
      toastCreatedDesc: (username) => `${username} 現在可使用帳號密碼登入。`,
      toastCopied: '已複製登入資訊至剪貼簿',
      toastRemoved: '已從清單移除紀錄',
    },

    errorBoundary: {
      title: '系統發生預期外錯誤',
      body: 'IRB 工作區遇到暫時性異常，重新整理頁面通常即可排除連線或工作階段問題。',
      reload: '重新整理頁面',
    },
  },
};
