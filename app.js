// Données de l'application
let appData = {
  etudiants: [
    {id: 1, nom: "Martin", prenom: "Julie", specialite: "Urgences", email: "julie.martin@med.fr"},
    {id: 2, nom: "Dubois", prenom: "Pierre", specialite: "Cardiologie", email: "pierre.dubois@med.fr"},
    {id: 3, nom: "Moreau", prenom: "Sarah", specialite: "Urgences", email: "sarah.moreau@med.fr"},
    {id: 4, nom: "Leroy", prenom: "Antoine", specialite: "Réanimation", email: "antoine.leroy@med.fr"},
    {id: 5, nom: "Roux", prenom: "Camille", specialite: "Médecine générale", email: "camille.roux@med.fr"},
    {id: 6, nom: "Garcia", prenom: "Lucas", specialite: "Urgences", email: "lucas.garcia@med.fr"}
  ],
  typesGarde: [
    {code: "VRM_JOUR", label: "VRM Jour", description: "Véhicule Radio Médicalisé - Service de jour", couleur: "#3B82F6"},
    {code: "VRM_NUIT", label: "VRM Nuit", description: "Véhicule Radio Médicalisé - Service de nuit", couleur: "#1E40AF"},
    {code: "VSAV_JOUR", label: "VSAV Jour", description: "Véhicule de Secours et d'Assistance aux Victimes - Service de jour", couleur: "#10B981"},
    {code: "VSAV_NUIT", label: "VSAV Nuit", description: "Véhicule de Secours et d'Assistance aux Victimes - Service de nuit", couleur: "#047857"}
  ],
  horaires: {
    "VRM_JOUR": "08h00 - 20h00",
    "VRM_NUIT": "20h00 - 08h00",
    "VSAV_JOUR": "08h00 - 20h00", 
    "VSAV_NUIT": "20h00 - 08h00"
  },
  disponibilites: {}, // Structure: {studentId: {year: {month: {day: {VRM_JOUR: true/false, ...}}}}}
  gardes: {}, // Structure: {year: {month: {day: {VRM_JOUR: studentId, ...}}}}
  reglementGarde: {
    maxGardesParMois: 8,
    minReposEntreGardes: 8,
    maxHeuresConsecutives: 24,
    dureeGardeStandard: 12
  },
  interface: {
    couleursDisponibilite: {
      disponible: "#10B981",
      nonDisponible: "#EF4444", 
      nonRenseigne: "#9CA3AF"
    }
  },
  nextStudentId: 7
};

// Variables globales
let currentMonth = 8; // Septembre (index 8)
let currentYear = 2025;
let currentAssignSlot = null;
let activeTab = 'admin';
let selectedStudentId = null;

// Fonctions globales pour les appels depuis le HTML
window.openAssignModal = function(day, guardType) {
  console.log('Ouverture modal pour:', day, guardType);
  currentAssignSlot = { day, guardType };
  
  const typeData = appData.typesGarde.find(t => t.code === guardType);
  const horaire = appData.horaires[guardType];
  const assignedStudent = getAssignedStudent(day, guardType);
  const availableStudents = getAvailableStudents(day, guardType);
  
  // Remplir les informations
  const assignInfo = document.getElementById('assignInfo');
  if (assignInfo) {
    assignInfo.innerHTML = `
      <div class="assign-detail">
        <span class="assign-label">Date:</span>
        <span class="assign-value">${day} ${getMonthName(currentMonth)} ${currentYear}</span>
      </div>
      <div class="assign-detail">
        <span class="assign-label">Type de garde:</span>
        <span class="assign-value">${typeData.label}</span>
      </div>
      <div class="assign-detail">
        <span class="assign-label">Horaires:</span>
        <span class="assign-value">${horaire}</span>
      </div>
    `;
  }

  // Afficher les disponibilités
  const availabilityInfo = document.getElementById('availabilityInfo');
  if (availabilityInfo) {
    if (availableStudents.length > 0) {
      availabilityInfo.innerHTML = `
        <h4>Étudiants disponibles (${availableStudents.length}) :</h4>
        ${availableStudents.map(student => 
          `<div class="assign-detail">
            <span class="assign-label">${student.prenom} ${student.nom}</span>
            <span class="assign-value">${student.specialite}</span>
          </div>`
        ).join('')}
      `;
    } else {
      availabilityInfo.innerHTML = `
        <h4 style="color: var(--color-error)">Aucun étudiant disponible pour ce créneau</h4>
        <p>Les étudiants doivent d'abord saisir leurs disponibilités.</p>
      `;
    }
  }

  // Remplir la liste des étudiants
  populateStudentSelect(assignedStudent, availableStudents);

  // Afficher/masquer le bouton de retrait
  const removeBtn = document.getElementById('removeAssign');
  if (removeBtn) {
    removeBtn.style.display = assignedStudent ? 'inline-block' : 'none';
  }

  showAssignModal();
};

window.toggleAvailability = function(day, guardType) {
  if (!selectedStudentId) return;
  
  const currentValue = getStudentAvailability(selectedStudentId, day, guardType);
  let newValue;
  
  // Cycle : undefined -> true -> false -> undefined
  if (currentValue === undefined) {
    newValue = true;
  } else if (currentValue === true) {
    newValue = false;
  } else {
    newValue = undefined;
  }
  
  if (newValue === undefined) {
    // Supprimer la disponibilité
    if (appData.disponibilites[selectedStudentId] &&
        appData.disponibilites[selectedStudentId][currentYear] &&
        appData.disponibilites[selectedStudentId][currentYear][currentMonth] &&
        appData.disponibilites[selectedStudentId][currentYear][currentMonth][day]) {
      delete appData.disponibilites[selectedStudentId][currentYear][currentMonth][day][guardType];
    }
  } else {
    setStudentAvailability(selectedStudentId, day, guardType, newValue);
  }
  
  // Rerender le calendrier étudiant
  renderStudentCalendar();
  updateAvailabilitySummary();
};

window.removeStudent = function(studentId) {
  if (confirm('Êtes-vous sûr de vouloir supprimer cet étudiant ? Toutes ses gardes et disponibilités seront également supprimées.')) {
    // Supprimer l'étudiant
    appData.etudiants = appData.etudiants.filter(e => e.id !== studentId);
    
    // Supprimer les disponibilités
    delete appData.disponibilites[studentId];
    
    // Supprimer toutes les gardes attribuées à cet étudiant
    Object.keys(appData.gardes).forEach(year => {
      Object.keys(appData.gardes[year] || {}).forEach(month => {
        Object.keys(appData.gardes[year][month] || {}).forEach(day => {
          Object.keys(appData.gardes[year][month][day] || {}).forEach(guardType => {
            if (appData.gardes[year][month][day][guardType] === studentId) {
              delete appData.gardes[year][month][day][guardType];
            }
          });
        });
      });
    });
    
    // Réinitialiser la sélection si c'était l'étudiant sélectionné
    if (selectedStudentId === studentId) {
      selectedStudentId = null;
      const dropdown = document.getElementById('studentSelectorDropdown');
      if (dropdown) dropdown.value = '';
    }
    
    renderStudentsList();
    populateStudentSelector();
    renderCurrentView();
    
    alert('Étudiant supprimé avec succès !');
  }
};

// Initialisation de l'application
document.addEventListener('DOMContentLoaded', function() {
  console.log('Application initialisée');
  initializeApp();
});

function initializeApp() {
  setupEventListeners();
  updateDateSelectors();
  // Peupler immédiatement le sélecteur d'étudiant au chargement
  populateStudentSelector();
  renderCurrentView();
}

function setupEventListeners() {
  console.log('Setup event listeners');
  
  // Navigation par onglets
  document.querySelectorAll('.tab-button').forEach(button => {
    button.addEventListener('click', function(e) {
      e.preventDefault();
      console.log('Tab clicked:', this.getAttribute('data-tab'));
      switchTab(this.getAttribute('data-tab'));
    });
  });

  // Sélecteurs de date
  const monthSelector = document.getElementById('monthSelector');
  const yearSelector = document.getElementById('yearSelector');
  
  if (monthSelector) {
    monthSelector.addEventListener('change', function() {
      console.log('Month changed to:', this.value);
      currentMonth = parseInt(this.value);
      renderCurrentView();
    });
  }
  
  if (yearSelector) {
    yearSelector.addEventListener('change', function() {
      console.log('Year changed to:', this.value);
      currentYear = parseInt(this.value);
      renderCurrentView();
    });
  }

  // Sélecteur d'étudiant pour le volet étudiant
  const studentSelector = document.getElementById('studentSelectorDropdown');
  if (studentSelector) {
    studentSelector.addEventListener('change', function() {
      console.log('Student selected:', this.value);
      selectedStudentId = this.value ? parseInt(this.value) : null;
      renderStudentView();
    });
  }

  // Boutons du volet admin
  const manageStudentsBtn = document.getElementById('manageStudentsBtn');
  const statisticsBtn = document.getElementById('statisticsBtn');
  const exportBtn = document.getElementById('exportBtn');
  
  if (manageStudentsBtn) {
    manageStudentsBtn.addEventListener('click', function(e) {
      e.preventDefault();
      console.log('Manage students clicked');
      showStudentModal();
    });
  }
  
  if (statisticsBtn) {
    statisticsBtn.addEventListener('click', function(e) {
      e.preventDefault();
      console.log('Statistics clicked');
      showStatisticsModal();
    });
  }
  
  if (exportBtn) {
    exportBtn.addEventListener('click', function(e) {
      e.preventDefault();
      console.log('Export clicked');
      exportPlanning();
    });
  }

  // Boutons du volet étudiant
  const quickSelectBtn = document.getElementById('quickSelectBtn');
  if (quickSelectBtn) {
    quickSelectBtn.addEventListener('click', function(e) {
      e.preventDefault();
      console.log('Quick select clicked');
      showQuickSelectModal();
    });
  }

  // Setup modal event listeners
  setupModalEventListeners();
}

function setupModalEventListeners() {
  // Modal gestion étudiants
  const closeStudentModal = document.getElementById('closeStudentModal');
  const studentForm = document.getElementById('studentForm');
  
  if (closeStudentModal) {
    closeStudentModal.addEventListener('click', function(e) {
      e.preventDefault();
      hideStudentModal();
    });
  }
  
  if (studentForm) {
    studentForm.addEventListener('submit', addStudent);
  }

  // Modal attribution
  const closeAssignModal = document.getElementById('closeAssignModal');
  const cancelAssign = document.getElementById('cancelAssign');
  const confirmAssign = document.getElementById('confirmAssign');
  const removeAssign = document.getElementById('removeAssign');
  
  if (closeAssignModal) {
    closeAssignModal.addEventListener('click', function(e) {
      e.preventDefault();
      hideAssignModal();
    });
  }
  
  if (cancelAssign) {
    cancelAssign.addEventListener('click', function(e) {
      e.preventDefault();
      hideAssignModal();
    });
  }
  
  if (confirmAssign) {
    confirmAssign.addEventListener('click', function(e) {
      e.preventDefault();
      confirmAssignment();
    });
  }
  
  if (removeAssign) {
    removeAssign.addEventListener('click', function(e) {
      e.preventDefault();
      removeAssignment();
    });
  }

  // Modal statistiques
  const closeStatisticsModal = document.getElementById('closeStatisticsModal');
  if (closeStatisticsModal) {
    closeStatisticsModal.addEventListener('click', function(e) {
      e.preventDefault();
      hideStatisticsModal();
    });
  }

  // Modal actions rapides
  const closeQuickSelectModal = document.getElementById('closeQuickSelectModal');
  if (closeQuickSelectModal) {
    closeQuickSelectModal.addEventListener('click', function(e) {
      e.preventDefault();
      hideQuickSelectModal();
    });
  }

  // Actions rapides - Setup initial
  setupQuickActionButtons();

  // Fermer les modals en cliquant à l'extérieur
  document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
      hideAllModals();
    }
  });
}

function setupQuickActionButtons() {
  // Actions rapides
  document.querySelectorAll('[data-guard-type][data-action]').forEach(btn => {
    btn.addEventListener('click', function() {
      const guardType = this.getAttribute('data-guard-type');
      const action = this.getAttribute('data-action');
      console.log('Quick action:', guardType, action);
      performQuickAction(guardType, action);
    });
  });

  const selectAllBtn = document.getElementById('selectAllAvailabilities');
  const deselectAllBtn = document.getElementById('deselectAllAvailabilities');
  
  if (selectAllBtn) {
    selectAllBtn.addEventListener('click', () => {
      console.log('Select all availabilities');
      performGlobalAction('select-all');
    });
  }
  
  if (deselectAllBtn) {
    deselectAllBtn.addEventListener('click', () => {
      console.log('Deselect all availabilities');
      performGlobalAction('deselect-all');
    });
  }
}

function switchTab(tabName) {
  console.log('Switching to tab:', tabName);
  activeTab = tabName;
  
  // Mettre à jour les boutons d'onglet
  document.querySelectorAll('.tab-button').forEach(btn => {
    btn.classList.remove('active');
  });
  
  const activeTabBtn = document.querySelector(`[data-tab="${tabName}"]`);
  if (activeTabBtn) activeTabBtn.classList.add('active');
  
  // Afficher/masquer les panneaux
  const adminPanel = document.getElementById('adminPanel');
  const studentPanel = document.getElementById('studentPanel');
  
  if (adminPanel) adminPanel.classList.toggle('hidden', tabName !== 'admin');
  if (studentPanel) studentPanel.classList.toggle('hidden', tabName !== 'student');
  
  // Afficher/masquer les actions appropriées
  const adminActions = document.getElementById('adminActions');
  const studentActions = document.getElementById('studentActions');
  
  if (adminActions) adminActions.classList.toggle('hidden', tabName !== 'admin');
  if (studentActions) studentActions.classList.toggle('hidden', tabName !== 'student');
  
  // Re-peupler le sélecteur d'étudiant si on passe au volet étudiant
  if (tabName === 'student') {
    populateStudentSelector();
  }
  
  // Rendre la vue appropriée
  renderCurrentView();
}

function renderCurrentView() {
  console.log('Rendering current view, active tab:', activeTab);
  if (activeTab === 'admin') {
    renderAdminCalendar();
  } else if (activeTab === 'student') {
    renderStudentView();
  }
}

function updateDateSelectors() {
  const monthSelector = document.getElementById('monthSelector');
  const yearSelector = document.getElementById('yearSelector');
  
  if (monthSelector) monthSelector.value = currentMonth;
  if (yearSelector) yearSelector.value = currentYear;
}

// VOLET ADMINISTRATEUR
function renderAdminCalendar() {
  console.log('Rendering admin calendar');
  const calendar = document.getElementById('adminCalendar');
  if (!calendar) return;
  
  calendar.innerHTML = '';
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  
  for (let day = 1; day <= daysInMonth; day++) {
    const dayCard = createAdminDayCard(day);
    calendar.appendChild(dayCard);
  }
}

function createAdminDayCard(day) {
  const date = new Date(currentYear, currentMonth, day);
  const dayOfWeek = date.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  
  const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  const dayName = dayNames[dayOfWeek];

  const dayCard = document.createElement('div');
  dayCard.className = `day-card ${isWeekend ? 'weekend' : ''}`;

  dayCard.innerHTML = `
    <div class="day-header">
      <div class="day-info">
        <div class="day-number">${day}</div>
        <div class="day-name">${dayName}</div>
      </div>
    </div>
    <div class="guard-slots">
      ${createAdminGuardSlot(day, 'VRM_JOUR')}
      ${createAdminGuardSlot(day, 'VRM_NUIT')}
      ${createAdminGuardSlot(day, 'VSAV_JOUR')}
      ${createAdminGuardSlot(day, 'VSAV_NUIT')}
    </div>
  `;

  return dayCard;
}

function createAdminGuardSlot(day, guardType) {
  const typeData = appData.typesGarde.find(t => t.code === guardType);
  const horaire = appData.horaires[guardType];
  const assignedStudent = getAssignedStudent(day, guardType);
  const availableStudents = getAvailableStudents(day, guardType);
  
  const slotClass = guardType.toLowerCase().replace('_', '-');
  const isAssigned = assignedStudent !== null;
  const hasConflict = isAssigned && !isStudentAvailable(assignedStudent.id, day, guardType);

  let content = `
    <div class="slot-header">${typeData.label}</div>
    <div class="slot-time">${horaire}</div>
  `;

  if (isAssigned) {
    content += `
      <div class="assigned-student">
        ${assignedStudent.prenom} ${assignedStudent.nom}
        <div class="student-specialty">${assignedStudent.specialite}</div>
      </div>
    `;
  }

  // Ajouter indicateur de disponibilité
  if (availableStudents.length > 0) {
    content += `<div class="availability-indicator available">${availableStudents.length} disponible(s)</div>`;
  } else {
    content += `<div class="availability-indicator unavailable">Aucun disponible</div>`;
  }

  const slotId = `admin_slot_${day}_${guardType}`;
  const conflictClass = hasConflict ? 'conflict' : '';

  return `
    <div id="${slotId}" class="guard-slot ${slotClass} ${isAssigned ? 'assigned' : ''} ${conflictClass}" 
         onclick="openAssignModal(${day}, '${guardType}')">
      ${content}
    </div>
  `;
}

// VOLET ÉTUDIANT
function populateStudentSelector() {
  console.log('Populating student selector');
  const selector = document.getElementById('studentSelectorDropdown');
  if (!selector) {
    console.error('Student selector not found');
    return;
  }
  
  // Vider d'abord le sélecteur
  selector.innerHTML = '';
  
  // Option par défaut
  const defaultOption = document.createElement('option');
  defaultOption.value = '';
  defaultOption.textContent = '-- Choisir un étudiant --';
  selector.appendChild(defaultOption);
  
  // Ajouter chaque étudiant
  console.log('Adding students:', appData.etudiants);
  appData.etudiants.forEach(student => {
    const option = document.createElement('option');
    option.value = student.id.toString();
    option.textContent = `${student.prenom} ${student.nom}`;
    
    if (selectedStudentId === student.id) {
      option.selected = true;
    }
    
    selector.appendChild(option);
  });
  
  console.log('Student selector populated with', selector.children.length - 1, 'students');
}

function renderStudentView() {
  console.log('Rendering student view for student:', selectedStudentId);
  const studentInfo = document.getElementById('selectedStudentInfo');
  const calendar = document.getElementById('studentCalendar');
  
  if (!selectedStudentId) {
    if (studentInfo) studentInfo.classList.add('hidden');
    if (calendar) {
      calendar.innerHTML = `
        <div class="student-empty-state">
          <h3>Aucun étudiant sélectionné</h3>
          <p>Veuillez sélectionner un étudiant dans la liste déroulante pour saisir ses disponibilités.</p>
        </div>
      `;
    }
    return;
  }

  const student = appData.etudiants.find(e => e.id === selectedStudentId);
  if (!student) return;

  // Afficher les informations de l'étudiant
  if (studentInfo) {
    studentInfo.classList.remove('hidden');
    const nameElement = document.getElementById('selectedStudentName');
    if (nameElement) nameElement.textContent = `${student.prenom} ${student.nom}`;
  }
  
  // Mettre à jour le résumé
  updateAvailabilitySummary();
  
  // Rendre le calendrier étudiant
  renderStudentCalendar();
}

function renderStudentCalendar() {
  console.log('Rendering student calendar');
  const calendar = document.getElementById('studentCalendar');
  if (!calendar || !selectedStudentId) return;
  
  calendar.innerHTML = '';
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  
  for (let day = 1; day <= daysInMonth; day++) {
    const dayCard = createStudentDayCard(day);
    calendar.appendChild(dayCard);
  }

  // Ajouter la légende des couleurs
  const legend = document.createElement('div');
  legend.className = 'color-legend';
  legend.innerHTML = `
    <div class="legend-item">
      <div class="legend-color available"></div>
      <span>Disponible</span>
    </div>
    <div class="legend-item">
      <div class="legend-color unavailable"></div>
      <span>Non disponible</span>
    </div>
    <div class="legend-item">
      <div class="legend-color unset"></div>
      <span>Non renseigné</span>
    </div>
  `;
  calendar.appendChild(legend);
}

function createStudentDayCard(day) {
  const date = new Date(currentYear, currentMonth, day);
  const dayOfWeek = date.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  
  const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  const dayName = dayNames[dayOfWeek];

  const dayCard = document.createElement('div');
  dayCard.className = `day-card ${isWeekend ? 'weekend' : ''}`;

  dayCard.innerHTML = `
    <div class="day-header">
      <div class="day-info">
        <div class="day-number">${day}</div>
        <div class="day-name">${dayName}</div>
      </div>
    </div>
    <div class="availability-slots">
      ${createStudentAvailabilitySlot(day, 'VRM_JOUR')}
      ${createStudentAvailabilitySlot(day, 'VRM_NUIT')}
      ${createStudentAvailabilitySlot(day, 'VSAV_JOUR')}
      ${createStudentAvailabilitySlot(day, 'VSAV_NUIT')}
    </div>
  `;

  return dayCard;
}

function createStudentAvailabilitySlot(day, guardType) {
  const typeData = appData.typesGarde.find(t => t.code === guardType);
  const horaire = appData.horaires[guardType];
  const availability = getStudentAvailability(selectedStudentId, day, guardType);
  
  const slotClass = guardType.toLowerCase().replace('_', '-');
  let availabilityClass = 'unset';
  let statusText = 'Non renseigné';
  
  if (availability === true) {
    availabilityClass = 'available';
    statusText = 'Disponible';
  } else if (availability === false) {
    availabilityClass = 'unavailable';
    statusText = 'Non disponible';
  }

  const slotId = `student_slot_${day}_${guardType}`;

  return `
    <div id="${slotId}" class="availability-slot ${slotClass} ${availabilityClass}" 
         onclick="toggleAvailability(${day}, '${guardType}')">
      <div class="slot-header">${typeData.label}</div>
      <div class="slot-time">${horaire}</div>
      <div class="availability-status ${availabilityClass}">${statusText}</div>
    </div>
  `;
}

// GESTION DES DISPONIBILITÉS
function getStudentAvailability(studentId, day, guardType) {
  if (!appData.disponibilites[studentId] ||
      !appData.disponibilites[studentId][currentYear] ||
      !appData.disponibilites[studentId][currentYear][currentMonth] ||
      !appData.disponibilites[studentId][currentYear][currentMonth][day]) {
    return undefined; // Non renseigné
  }
  
  return appData.disponibilites[studentId][currentYear][currentMonth][day][guardType];
}

function setStudentAvailability(studentId, day, guardType, available) {
  // Initialiser la structure si nécessaire
  if (!appData.disponibilites[studentId]) {
    appData.disponibilites[studentId] = {};
  }
  if (!appData.disponibilites[studentId][currentYear]) {
    appData.disponibilites[studentId][currentYear] = {};
  }
  if (!appData.disponibilites[studentId][currentYear][currentMonth]) {
    appData.disponibilites[studentId][currentYear][currentMonth] = {};
  }
  if (!appData.disponibilites[studentId][currentYear][currentMonth][day]) {
    appData.disponibilites[studentId][currentYear][currentMonth][day] = {};
  }
  
  appData.disponibilites[studentId][currentYear][currentMonth][day][guardType] = available;
  
  // Sauvegarder (simulation)
  showSaveIndicator();
}

function updateAvailabilitySummary() {
  if (!selectedStudentId) return;
  
  let available = 0;
  let unavailable = 0;
  let unset = 0;
  
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  
  for (let day = 1; day <= daysInMonth; day++) {
    appData.typesGarde.forEach(type => {
      const availability = getStudentAvailability(selectedStudentId, day, type.code);
      if (availability === true) {
        available++;
      } else if (availability === false) {
        unavailable++;
      } else {
        unset++;
      }
    });
  }
  
  const availableCountEl = document.getElementById('availableCount');
  const unavailableCountEl = document.getElementById('unavailableCount');
  const unsetCountEl = document.getElementById('unsetCount');
  
  if (availableCountEl) availableCountEl.textContent = available;
  if (unavailableCountEl) unavailableCountEl.textContent = unavailable;
  if (unsetCountEl) unsetCountEl.textContent = unset;
}

// FONCTIONS UTILITAIRES
function getAssignedStudent(day, guardType) {
  if (!appData.gardes[currentYear] || 
      !appData.gardes[currentYear][currentMonth] || 
      !appData.gardes[currentYear][currentMonth][day] ||
      !appData.gardes[currentYear][currentMonth][day][guardType]) {
    return null;
  }
  
  const studentId = appData.gardes[currentYear][currentMonth][day][guardType];
  return appData.etudiants.find(e => e.id === studentId);
}

function getAvailableStudents(day, guardType) {
  return appData.etudiants.filter(student => 
    isStudentAvailable(student.id, day, guardType)
  );
}

function isStudentAvailable(studentId, day, guardType) {
  const availability = getStudentAvailability(studentId, day, guardType);
  return availability === true;
}

function showSaveIndicator() {
  // Éviter les doublons
  const existing = document.querySelector('.save-indicator');
  if (existing) return;
  
  const indicator = document.createElement('div');
  indicator.className = 'save-indicator';
  indicator.textContent = 'Sauvegardé ✓';
  document.body.appendChild(indicator);
  
  setTimeout(() => indicator.classList.add('show'), 10);
  
  setTimeout(() => {
    indicator.classList.remove('show');
    setTimeout(() => {
      if (document.body.contains(indicator)) {
        document.body.removeChild(indicator);
      }
    }, 300);
  }, 2000);
}

// ACTIONS RAPIDES
function performQuickAction(guardType, action) {
  if (!selectedStudentId) {
    alert('Veuillez d\'abord sélectionner un étudiant');
    return;
  }
  
  console.log('Performing quick action:', guardType, action, 'for student:', selectedStudentId);
  
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const value = action === 'select-all';
  
  for (let day = 1; day <= daysInMonth; day++) {
    setStudentAvailability(selectedStudentId, day, guardType, value);
  }
  
  renderStudentCalendar();
  updateAvailabilitySummary();
  hideQuickSelectModal();
}

function performGlobalAction(action) {
  if (!selectedStudentId) {
    alert('Veuillez d\'abord sélectionner un étudiant');
    return;
  }
  
  console.log('Performing global action:', action, 'for student:', selectedStudentId);
  
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const value = action === 'select-all';
  
  for (let day = 1; day <= daysInMonth; day++) {
    appData.typesGarde.forEach(type => {
      setStudentAvailability(selectedStudentId, day, type.code, value);
    });
  }
  
  renderStudentCalendar();
  updateAvailabilitySummary();
  hideQuickSelectModal();
}

// ATTRIBUTION DES GARDES
function populateStudentSelect(assignedStudent, availableStudents) {
  const studentSelect = document.getElementById('studentSelect');
  if (!studentSelect) return;
  
  // Vider la liste
  studentSelect.innerHTML = '';
  
  // Option par défaut
  const defaultOption = document.createElement('option');
  defaultOption.value = '';
  defaultOption.textContent = '-- Choisir un étudiant --';
  studentSelect.appendChild(defaultOption);
  
  // Ajouter chaque étudiant avec indication de disponibilité
  appData.etudiants.forEach(student => {
    const option = document.createElement('option');
    option.value = student.id.toString();
    
    const isAvailable = availableStudents.some(s => s.id === student.id);
    const availabilityIcon = isAvailable ? ' ✓' : ' ⚠️';
    
    option.textContent = `${student.prenom} ${student.nom} (${student.specialite})${availabilityIcon}`;
    
    if (assignedStudent && assignedStudent.id === student.id) {
      option.selected = true;
    }
    
    if (!isAvailable) {
      option.style.color = 'var(--color-error)';
    }
    
    studentSelect.appendChild(option);
  });
}

function confirmAssignment() {
  const studentSelect = document.getElementById('studentSelect');
  if (!studentSelect) {
    console.error('studentSelect non trouvé');
    return;
  }
  
  const studentId = studentSelect.value;
  
  if (!studentId) {
    alert('Veuillez sélectionner un étudiant');
    return;
  }

  const { day, guardType } = currentAssignSlot;
  
  // Vérification des règles de garde
  if (!canAssignGuard(parseInt(studentId), day, guardType)) {
    return;
  }
  
  // Initialiser la structure si nécessaire
  if (!appData.gardes[currentYear]) appData.gardes[currentYear] = {};
  if (!appData.gardes[currentYear][currentMonth]) appData.gardes[currentYear][currentMonth] = {};
  if (!appData.gardes[currentYear][currentMonth][day]) appData.gardes[currentYear][currentMonth][day] = {};
  
  // Attribuer la garde
  appData.gardes[currentYear][currentMonth][day][guardType] = parseInt(studentId);
  
  hideAssignModal();
  renderAdminCalendar();
}

function canAssignGuard(studentId, day, guardType) {
  // Vérifier si l'étudiant est disponible
  if (!isStudentAvailable(studentId, day, guardType)) {
    const student = appData.etudiants.find(e => e.id === studentId);
    if (!confirm(`${student.prenom} ${student.nom} n'a pas indiqué être disponible pour ce créneau. Continuer quand même ?`)) {
      return false;
    }
  }

  // Vérifier le nombre maximum de gardes par mois
  const currentMonthGuards = countStudentGuards(studentId, currentYear, currentMonth);
  if (currentMonthGuards >= appData.reglementGarde.maxGardesParMois) {
    alert(`Cet étudiant a déjà atteint le maximum de ${appData.reglementGarde.maxGardesParMois} gardes ce mois-ci.`);
    return false;
  }

  // Vérifier le temps de repos minimum entre gardes
  if (!hasMinimumRest(studentId, day, guardType)) {
    alert(`L'étudiant doit avoir au moins ${appData.reglementGarde.minReposEntreGardes}h de repos entre deux gardes.`);
    return false;
  }

  return true;
}

function countStudentGuards(studentId, year, month) {
  let count = 0;
  if (appData.gardes[year] && appData.gardes[year][month]) {
    Object.keys(appData.gardes[year][month]).forEach(day => {
      Object.values(appData.gardes[year][month][day]).forEach(assignedId => {
        if (assignedId === studentId) {
          count++;
        }
      });
    });
  }
  return count;
}

function hasMinimumRest(studentId, day, guardType) {
  if (!appData.gardes[currentYear] || !appData.gardes[currentYear][currentMonth]) {
    return true;
  }

  const currentDay = parseInt(day);
  
  // Vérifier le jour précédent et suivant
  for (let checkDay = currentDay - 1; checkDay <= currentDay + 1; checkDay += 2) {
    if (checkDay < 1 || checkDay > 31) continue;
    
    const dayGuards = appData.gardes[currentYear][currentMonth][checkDay];
    if (!dayGuards) continue;
    
    Object.entries(dayGuards).forEach(([existingGuardType, existingStudentId]) => {
      if (existingStudentId === studentId) {
        // Vérifier les heures de fin/début entre les gardes
        if (!hasValidRestPeriod(guardType, existingGuardType, currentDay, checkDay)) {
          return false;
        }
      }
    });
  }
  
  return true;
}

function hasValidRestPeriod(newGuardType, existingGuardType, newDay, existingDay) {
  if (existingDay === newDay - 1) {
    // Garde existante la veille
    if (existingGuardType.includes('NUIT') && newGuardType.includes('JOUR')) {
      return false;
    }
  } else if (existingDay === newDay + 1) {
    // Garde existante le lendemain
    if (newGuardType.includes('NUIT') && existingGuardType.includes('JOUR')) {
      return false;
    }
  }
  
  return true;
}

function removeAssignment() {
  if (!currentAssignSlot) return;
  
  const { day, guardType } = currentAssignSlot;
  
  if (appData.gardes[currentYear] && 
      appData.gardes[currentYear][currentMonth] && 
      appData.gardes[currentYear][currentMonth][day]) {
    delete appData.gardes[currentYear][currentMonth][day][guardType];
  }
  
  hideAssignModal();
  renderAdminCalendar();
}

// GESTION DES ÉTUDIANTS
function showStudentModal() {
  renderStudentsList();
  const modal = document.getElementById('studentModal');
  if (modal) {
    modal.classList.remove('hidden');
  }
}

function hideStudentModal() {
  const modal = document.getElementById('studentModal');
  if (modal) {
    modal.classList.add('hidden');
  }
  const form = document.getElementById('studentForm');
  if (form) {
    form.reset();
  }
}

function addStudent(e) {
  e.preventDefault();
  
  const nom = document.getElementById('studentNom').value.trim();
  const prenom = document.getElementById('studentPrenom').value.trim();
  const specialite = document.getElementById('studentSpecialite').value.trim();
  
  if (!nom || !prenom || !specialite) {
    alert('Veuillez remplir tous les champs');
    return;
  }

  const newStudent = {
    id: appData.nextStudentId++,
    nom: nom,
    prenom: prenom,
    specialite: specialite,
    email: `${prenom.toLowerCase()}.${nom.toLowerCase()}@med.fr`
  };

  appData.etudiants.push(newStudent);
  
  const form = document.getElementById('studentForm');
  if (form) {
    form.reset();
  }
  
  renderStudentsList();
  populateStudentSelector(); // Mettre à jour le sélecteur du volet étudiant
  
  alert(`Étudiant ${newStudent.prenom} ${newStudent.nom} ajouté avec succès !`);
}

function renderStudentsList() {
  const studentsList = document.getElementById('studentsList');
  if (!studentsList) return;
  
  if (appData.etudiants.length === 0) {
    studentsList.innerHTML = '<div class="empty-state">Aucun étudiant enregistré</div>';
    return;
  }

  studentsList.innerHTML = appData.etudiants.map(student => `
    <div class="student-item">
      <div class="student-info">
        <div class="student-name">${student.prenom} ${student.nom}</div>
        <div class="student-specialty-item">${student.specialite}</div>
      </div>
      <div class="student-actions">
        <button class="btn-delete" onclick="removeStudent(${student.id})">
          Supprimer
        </button>
      </div>
    </div>
  `).join('');
}

// STATISTIQUES
function showStatisticsModal() {
  renderStatistics();
  const modal = document.getElementById('statisticsModal');
  if (modal) {
    modal.classList.remove('hidden');
  }
}

function hideStatisticsModal() {
  const modal = document.getElementById('statisticsModal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

function renderStatistics() {
  const stats = calculateStatistics();
  const content = document.getElementById('statisticsContent');
  if (!content) return;
  
  content.innerHTML = `
    <div class="statistics-grid">
      <div class="stat-card">
        <div class="stat-header">Gardes par étudiant ce mois</div>
        ${Object.entries(stats.studentGuards).map(([studentId, count]) => {
          const student = appData.etudiants.find(e => e.id === parseInt(studentId));
          return student ? `
            <div class="stat-item">
              <span class="stat-name">${student.prenom} ${student.nom}</span>
              <span class="stat-count">${count}</span>
            </div>
          ` : '';
        }).join('')}
      </div>
      
      <div class="stat-card">
        <div class="stat-header">Répartition par type de garde</div>
        ${Object.entries(stats.guardTypes).map(([type, count]) => {
          const typeLabel = appData.typesGarde.find(t => t.code === type)?.label || type;
          return `
            <div class="stat-item">
              <span class="stat-name">${typeLabel}</span>
              <span class="stat-count">${count}</span>
            </div>
          `;
        }).join('')}
      </div>
      
      <div class="stat-card">
        <div class="stat-header">Disponibilités saisies</div>
        ${Object.entries(stats.availabilities).map(([studentId, count]) => {
          const student = appData.etudiants.find(e => e.id === parseInt(studentId));
          const percentage = Math.round((count / stats.totalSlots) * 100);
          return student ? `
            <div class="stat-item">
              <span class="stat-name">${student.prenom} ${student.nom}</span>
              <span class="stat-count">${percentage}%</span>
            </div>
          ` : '';
        }).join('')}
      </div>
      
      <div class="stat-card">
        <div class="stat-header">Résumé du mois</div>
        <div class="stat-item">
          <span class="stat-name">Total gardes attribuées</span>
          <span class="stat-count">${stats.totalAssigned}</span>
        </div>
        <div class="stat-item">
          <span class="stat-name">Gardes non attribuées</span>
          <span class="stat-count">${stats.totalSlots - stats.totalAssigned}</span>
        </div>
        <div class="stat-item">
          <span class="stat-name">Taux de couverture</span>
          <span class="stat-count">${Math.round((stats.totalAssigned / stats.totalSlots) * 100)}%</span>
        </div>
      </div>
    </div>
  `;
}

function calculateStatistics() {
  const stats = {
    studentGuards: {},
    guardTypes: {},
    availabilities: {},
    totalAssigned: 0,
    totalSlots: 0
  };

  // Initialiser les compteurs
  appData.etudiants.forEach(student => {
    stats.studentGuards[student.id] = 0;
    stats.availabilities[student.id] = 0;
  });
  
  appData.typesGarde.forEach(type => {
    stats.guardTypes[type.code] = 0;
  });

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  stats.totalSlots = daysInMonth * 4; // 4 types de garde par jour

  // Compter les gardes du mois actuel
  if (appData.gardes[currentYear] && appData.gardes[currentYear][currentMonth]) {
    Object.keys(appData.gardes[currentYear][currentMonth]).forEach(day => {
      Object.keys(appData.gardes[currentYear][currentMonth][day]).forEach(guardType => {
        const studentId = appData.gardes[currentYear][currentMonth][day][guardType];
        if (studentId) {
          stats.studentGuards[studentId]++;
          stats.guardTypes[guardType]++;
          stats.totalAssigned++;
        }
      });
    });
  }

  // Compter les disponibilités saisies
  appData.etudiants.forEach(student => {
    for (let day = 1; day <= daysInMonth; day++) {
      appData.typesGarde.forEach(type => {
        const availability = getStudentAvailability(student.id, day, type.code);
        if (availability !== undefined) {
          stats.availabilities[student.id]++;
        }
      });
    }
  });

  return stats;
}

// EXPORT
function exportPlanning() {
  try {
    const data = {
      mois: getMonthName(currentMonth),
      annee: currentYear,
      dateExport: new Date().toISOString(),
      etudiants: appData.etudiants,
      gardes: appData.gardes[currentYear] ? appData.gardes[currentYear][currentMonth] || {} : {},
      disponibilites: appData.disponibilites,
      statistiques: calculateStatistics(),
      typesGarde: appData.typesGarde,
      horaires: appData.horaires
    };

    let textContent = `PLANNING DE GARDE - ${data.mois.toUpperCase()} ${data.annee}\n`;
    textContent += `Exporté le: ${new Date().toLocaleString('fr-FR')}\n`;
    textContent += `Horaires: Jour 08h00-20h00 / Nuit 20h00-08h00\n\n`;
    
    textContent += `ÉTUDIANTS:\n`;
    data.etudiants.forEach(etudiant => {
      textContent += `- ${etudiant.prenom} ${etudiant.nom} (${etudiant.specialite})\n`;
    });
    
    textContent += `\nGARDES ATTRIBUÉES:\n`;
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    
    for (let day = 1; day <= daysInMonth; day++) {
      const dayGuards = data.gardes[day];
      if (dayGuards && Object.keys(dayGuards).length > 0) {
        textContent += `\nJour ${day}:\n`;
        Object.entries(dayGuards).forEach(([guardType, studentId]) => {
          const student = data.etudiants.find(e => e.id === studentId);
          const typeData = data.typesGarde.find(t => t.code === guardType);
          const horaire = data.horaires[guardType];
          if (student && typeData) {
            textContent += `  ${typeData.label} (${horaire}): ${student.prenom} ${student.nom}\n`;
          }
        });
      }
    }
    
    textContent += `\nSTATISTIQUES:\n`;
    textContent += `Total gardes attribuées: ${data.statistiques.totalAssigned}\n`;
    textContent += `Taux de couverture: ${Math.round((data.statistiques.totalAssigned / data.statistiques.totalSlots) * 100)}%\n`;

    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `planning_garde_${currentYear}_${String(currentMonth + 1).padStart(2, '0')}_${data.mois.toLowerCase()}.txt`;
    a.style.display = 'none';
    
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    
    alert(`Planning exporté avec succès !`);
    
  } catch (error) {
    console.error('Erreur lors de l\'export:', error);
    alert('Erreur lors de l\'export du planning. Consultez la console pour plus de détails.');
  }
}

// FONCTIONS MODAL
function showAssignModal() {
  const modal = document.getElementById('assignModal');
  if (modal) {
    modal.classList.remove('hidden');
  }
}

function hideAssignModal() {
  const modal = document.getElementById('assignModal');
  if (modal) {
    modal.classList.add('hidden');
  }
  currentAssignSlot = null;
}

function showQuickSelectModal() {
  console.log('Showing quick select modal, selected student:', selectedStudentId);
  if (!selectedStudentId) {
    alert('Veuillez d\'abord sélectionner un étudiant');
    return;
  }
  const modal = document.getElementById('quickSelectModal');
  if (modal) {
    modal.classList.remove('hidden');
    // Re-setup les event listeners après ouverture du modal
    setTimeout(setupQuickActionButtons, 10);
  }
}

function hideQuickSelectModal() {
  const modal = document.getElementById('quickSelectModal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

function hideAllModals() {
  hideStudentModal();
  hideAssignModal();
  hideStatisticsModal();
  hideQuickSelectModal();
}

// UTILITAIRES
function getMonthName(month) {
  const months = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ];
  return months[month];
}