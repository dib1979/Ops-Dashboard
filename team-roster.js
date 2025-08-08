// Team Roster Management System - Standalone JavaScript

// Data structures
let resolvers = JSON.parse(localStorage.getItem('team_resolvers') || '[]');
let leaveRequests = JSON.parse(localStorage.getItem('team_leaves') || '[]');
let generatedRoster = [];
let csvData = null; // Store uploaded CSV data

// Shift definitions
const SHIFTS = {
    morning: { name: 'Morning', start: '08:00', end: '17:00', display: '8:00 AM - 5:00 PM' },
    afternoon: { name: 'Afternoon', start: '12:00', end: '21:00', display: '12:00 PM - 9:00 PM' }
};

// Working patterns - Two different weekly off schedules
const WORKING_PATTERNS = {
    pattern1: {
        name: 'Sun-Mon Off',
        workingDays: [2, 3, 4, 5, 6], // Tuesday to Saturday (5 days)
        offDays: [0, 1] // Sunday and Monday
    },
    pattern2: {
        name: 'Sat-Sun Off', 
        workingDays: [1, 2, 3, 4, 5], // Monday to Friday (5 days)
        offDays: [0, 6] // Saturday and Sunday
    }
};

// Legacy constants for backward compatibility
const WORKING_DAYS = [1, 2, 3, 4, 5, 6]; // All days except Sunday
const OFF_DAYS = [0]; // Sunday

// Initialize page when loaded
document.addEventListener('DOMContentLoaded', function() {
    initializePage();
});

// Initialize the page
function initializePage() {
    updateResolversList();
    updateLeaveRequestsList();
    updateLeaveResolverDropdown();
    updateTowerDropdowns(); // Update tower dropdowns with existing data
    updateStats();
    setDefaultDates();
    
    console.log('Team Roster System initialized successfully!');
}

// ==================== CSV IMPORT FUNCTIONALITY ====================

// Handle CSV file upload
function handleCSVUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const statusDiv = document.getElementById('csv-status');
    statusDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-spinner fa-spin"></i> Processing CSV file...</div>';
    
    Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: function(results) {
            if (results.errors.length > 0) {
                statusDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-exclamation-triangle"></i> Error parsing CSV: ' + results.errors[0].message + '</div>';
                return;
            }
            
            csvData = results.data;
            console.log('CSV loaded:', csvData.length, 'rows');
            
            // Validate required columns
            if (csvData.length > 0) {
                const firstRow = csvData[0];
                const hasResolverName = 'resolved_by_name' in firstRow || 'Resolved By Name' in firstRow;
                const hasTowerName = 'tower_name' in firstRow || 'Tower Name' in firstRow;
                
                if (!hasResolverName || !hasTowerName) {
                    statusDiv.innerHTML = '<div class="alert alert-warning"><i class="fas fa-exclamation-triangle"></i> CSV file should contain \'resolved_by_name\' and \'tower_name\' columns.</div>';
                    return;
                }
            }
            
            // Extract unique team members
            const uniqueTeamMembers = extractUniqueTeamMembers(csvData);
            
            statusDiv.innerHTML = `
                <div class="alert alert-success">
                    <i class="fas fa-check"></i> CSV processed successfully!<br>
                    <strong>${csvData.length}</strong> total records<br>
                    <strong>${uniqueTeamMembers.length}</strong> unique team members found
                </div>
                <div class="mt-2">
                    <h6>Preview of Team Members:</h6>
                    <div class="row">${uniqueTeamMembers.slice(0, 6).map(member => 
                        `<div class="col-md-6 mb-1"><small><i class="fas fa-user"></i> ${member.name} <span class="badge badge-sm bg-secondary">${member.tower}</span></small></div>`
                    ).join('')}</div>
                    ${uniqueTeamMembers.length > 6 ? '<small class="text-muted">...and ' + (uniqueTeamMembers.length - 6) + ' more</small>' : ''}
                </div>
            `;
            
            // Enable import button
            document.getElementById('import-btn').disabled = false;
        },
        error: function(error) {
            statusDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-exclamation-triangle"></i> Error reading file: ' + error.message + '</div>';
        }
    });
}

// Extract unique team members from CSV data
function extractUniqueTeamMembers(data) {
    const uniqueMembers = new Map();
    
    data.forEach(row => {
        // Handle different possible column name variations
        const resolverName = row['resolved_by_name'] || row['Resolved By Name'] || row['resolver_name'];
        const towerName = row['tower_name'] || row['Tower Name'] || row['tower'];
        
        if (resolverName && towerName && resolverName.trim() !== '' && towerName.trim() !== '') {
            const cleanName = resolverName.trim();
            const cleanTower = towerName.trim();
            
            // Use name as key to avoid duplicates
            if (!uniqueMembers.has(cleanName)) {
                uniqueMembers.set(cleanName, {
                    name: cleanName,
                    tower: cleanTower
                });
            }
        }
    });
    
    return Array.from(uniqueMembers.values())
        .sort((a, b) => a.tower.localeCompare(b.tower) || a.name.localeCompare(b.name));
}

// Import team members from CSV data
function importTeamFromCSV() {
    if (!csvData) {
        alert('Please upload a CSV file first');
        return;
    }
    
    const statusDiv = document.getElementById('csv-status');
    statusDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-spinner fa-spin"></i> Importing team members...</div>';
    
    const uniqueTeamMembers = extractUniqueTeamMembers(csvData);
    let importedCount = 0;
    let skippedCount = 0;
    
    // Clear existing resolvers if user confirms
    if (resolvers.length > 0) {
        if (!confirm(`You have ${resolvers.length} existing team members. Do you want to replace them with the imported data?`)) {
            return;
        }
        resolvers = [];
    }
    
    // Import unique team members
    uniqueTeamMembers.forEach(member => {
        // Check if already exists
        if (!resolvers.find(r => r.name.toLowerCase() === member.name.toLowerCase())) {
            const newResolver = {
                id: Date.now().toString() + '_' + Math.random().toString(36).substr(2, 9),
                name: member.name,
                tower: member.tower,
                addedDate: new Date().toISOString(),
                source: 'csv_import'
            };
            
            resolvers.push(newResolver);
            importedCount++;
        } else {
            skippedCount++;
        }
    });
    
    // Save to localStorage
    localStorage.setItem('team_resolvers', JSON.stringify(resolvers));
    
    // Update displays
    updateResolversList();
    updateLeaveResolverDropdown();
    updateStats();
    
    // Show success message
    statusDiv.innerHTML = `
        <div class="alert alert-success">
            <i class="fas fa-check"></i> Import completed!<br>
            <strong>${importedCount}</strong> team members imported<br>
            ${skippedCount > 0 ? `<strong>${skippedCount}</strong> duplicates skipped<br>` : ''}
            Ready to generate rosters!
        </div>
    `;
    
    console.log('Team members imported:', importedCount, 'Skipped:', skippedCount);
}

// Show manual entry form
function showManualEntry() {
    const manualEntryDiv = document.getElementById('manual-entry');
    if (manualEntryDiv.style.display === 'none') {
        manualEntryDiv.style.display = 'block';
    } else {
        manualEntryDiv.style.display = 'none';
    }
}

// Set default date range (4 weeks from next Tuesday)
function setDefaultDates() {
    const today = new Date();
    const startDate = new Date(today);
    
    // Find next Tuesday
    const daysUntilTuesday = (2 - today.getDay() + 7) % 7;
    if (daysUntilTuesday === 0 && today.getDay() !== 2) {
        startDate.setDate(today.getDate() + 7); // Next Tuesday if today is not Tuesday
    } else {
        startDate.setDate(today.getDate() + daysUntilTuesday);
    }
    
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 27); // 4 weeks
    
    document.getElementById('start-date').value = startDate.toISOString().split('T')[0];
    document.getElementById('end-date').value = endDate.toISOString().split('T')[0];
}

// Add new resolver
function addResolver() {
    const name = document.getElementById('resolver-name').value.trim();
    const tower = document.getElementById('resolver-tower').value;
    
    if (!name || !tower) {
        alert('Please fill in all team member details');
        return;
    }
    
    // Check for duplicate names
    if (resolvers.find(r => r.name.toLowerCase() === name.toLowerCase())) {
        alert('Team member with this name already exists');
        return;
    }
    
    const newResolver = {
        id: Date.now().toString(),
        name: name,
        tower: tower,
        addedDate: new Date().toISOString()
    };
    
    resolvers.push(newResolver);
    localStorage.setItem('team_resolvers', JSON.stringify(resolvers));
    
    // Clear form
    document.getElementById('resolver-name').value = '';
    document.getElementById('resolver-tower').value = '';
    
    // Update displays
    updateResolversList();
    updateLeaveResolverDropdown();
    updateStats();
    
    console.log('Added resolver:', newResolver);
}

// Remove resolver
function removeResolver(resolverId) {
    if (confirm('Are you sure you want to remove this team member?')) {
        resolvers = resolvers.filter(r => r.id !== resolverId);
        localStorage.setItem('team_resolvers', JSON.stringify(resolvers));
        
        // Remove associated leave requests
        leaveRequests = leaveRequests.filter(l => l.resolverId !== resolverId);
        localStorage.setItem('team_leaves', JSON.stringify(leaveRequests));
        
        updateResolversList();
        updateLeaveResolverDropdown();
        updateLeaveRequestsList();
        updateStats();
    }
}

// Update resolvers list display
function updateResolversList() {
    const listContainer = document.getElementById('resolvers-list');
    
    if (resolvers.length === 0) {
        listContainer.innerHTML = '<p class="text-muted text-center">No team members added yet</p>';
        return;
    }
    
    // Group by tower
    const towerGroups = {};
    resolvers.forEach(resolver => {
        if (!towerGroups[resolver.tower]) {
            towerGroups[resolver.tower] = [];
        }
        towerGroups[resolver.tower].push(resolver);
    });
    
    let html = '';
    Object.keys(towerGroups).sort().forEach(tower => {
        html += `<div class="mb-3">`;
        html += `<h6 class="text-primary"><i class="fas fa-building"></i> ${tower}</h6>`;
        towerGroups[tower].forEach(resolver => {
            html += `
                <div class="d-flex justify-content-between align-items-center p-2 border rounded mb-2 bg-light">
                    <span><i class="fas fa-user"></i> ${resolver.name}</span>
                    <button class="btn btn-sm btn-outline-danger" onclick="removeResolver('${resolver.id}')" title="Remove team member">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
        });
        html += '</div>';
    });
    
    listContainer.innerHTML = html;
}

// Update leave resolver dropdown
function updateLeaveResolverDropdown() {
    const dropdown = document.getElementById('leave-resolver');
    dropdown.innerHTML = '<option value="">Select Team Member</option>';
    
    resolvers.forEach(resolver => {
        dropdown.innerHTML += `<option value="${resolver.id}">${resolver.name} (${resolver.tower})</option>`;
    });
}

// Add leave request
function addLeave() {
    const resolverId = document.getElementById('leave-resolver').value;
    const date = document.getElementById('leave-date').value;
    const type = document.getElementById('leave-type').value;
    
    if (!resolverId || !date) {
        alert('Please fill in all leave details');
        return;
    }
    
    // Check if leave already exists for this resolver on this date
    if (leaveRequests.find(l => l.resolverId === resolverId && l.date === date)) {
        alert('Leave already exists for this team member on this date');
        return;
    }
    
    const resolver = resolvers.find(r => r.id === resolverId);
    const newLeave = {
        id: Date.now().toString(),
        resolverId: resolverId,
        resolverName: resolver.name,
        resolverTower: resolver.tower,
        date: date,
        type: type,
        addedDate: new Date().toISOString()
    };
    
    leaveRequests.push(newLeave);
    localStorage.setItem('team_leaves', JSON.stringify(leaveRequests));
    
    // Clear form
    document.getElementById('leave-resolver').value = '';
    document.getElementById('leave-date').value = '';
    document.getElementById('leave-type').value = 'sick';
    
    updateLeaveRequestsList();
    updateStats();
    
    console.log('Added leave:', newLeave);
}

// Remove leave request
function removeLeave(leaveId) {
    leaveRequests = leaveRequests.filter(l => l.id !== leaveId);
    localStorage.setItem('team_leaves', JSON.stringify(leaveRequests));
    updateLeaveRequestsList();
    updateStats();
}

// Update leave requests list
function updateLeaveRequestsList() {
    const container = document.getElementById('leave-requests');
    
    if (leaveRequests.length === 0) {
        container.innerHTML = '<p class="text-muted text-center">No leave requests</p>';
        return;
    }
    
    let html = '<div class="table-responsive"><table class="table table-sm table-hover"><thead class="table-light"><tr><th>Team Member</th><th>Date</th><th>Type</th><th>Action</th></tr></thead><tbody>';
    
    leaveRequests.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(leave => {
        const date = new Date(leave.date);
        const formattedDate = date.toLocaleDateString();
        const typeColor = {
            sick: 'danger',
            personal: 'warning',
            vacation: 'success',
            emergency: 'dark'
        }[leave.type] || 'secondary';
        
        html += `
            <tr>
                <td><strong>${leave.resolverName}</strong><br><small class="text-muted">${leave.resolverTower}</small></td>
                <td>${formattedDate}</td>
                <td><span class="badge bg-${typeColor}">${leave.type.charAt(0).toUpperCase() + leave.type.slice(1)}</span></td>
                <td><button class="btn btn-sm btn-outline-danger" onclick="removeLeave('${leave.id}')" title="Remove leave"><i class="fas fa-trash"></i></button></td>
            </tr>
        `;
    });
    
    html += '</tbody></table></div>';
    container.innerHTML = html;
}

// Generate roster - Enhanced version
function generateRoster() {
    const startDate = document.getElementById('start-date').value;
    const endDate = document.getElementById('end-date').value;
    const towerFilter = document.getElementById('tower-filter').value;
    const membersPerShift = parseInt(document.getElementById('members-per-shift').value) || 2;
    
    console.log('Generating roster - Start:', startDate, 'End:', endDate, 'Tower:', towerFilter, 'Members per shift:', membersPerShift);
    
    if (!startDate || !endDate) {
        alert('Please select start and end dates');
        return;
    }
    
    if (new Date(startDate) >= new Date(endDate)) {
        alert('End date must be after start date');
        return;
    }
    
    if (!towerFilter) {
        alert('Please select a tower to generate roster');
        return;
    }
    
    // Filter resolvers by selected tower
    const availableResolvers = resolvers.filter(r => r.tower === towerFilter);
    
    if (availableResolvers.length === 0) {
        alert(`No team members found for ${towerFilter}. Please import team data first.`);
        return;
    }
    
    if (availableResolvers.length < membersPerShift) {
        if (!confirm(`Only ${availableResolvers.length} members available for ${towerFilter}, but ${membersPerShift} requested per shift. Continue with available members?`)) {
            return;
        }
    }
    
    console.log('Available resolvers:', availableResolvers.length, 'for tower:', towerFilter);
    
    // Use enhanced roster generation with team member count
    generatedRoster = generateRosterWithTeamCount(startDate, endDate, availableResolvers, membersPerShift);
    displayRosterWithMultipleMembers(generatedRoster);
    updateStats();
    
    console.log('Generated', generatedRoster.length, 'roster entries with', membersPerShift, 'members per shift');
}

// Generate roster schedule algorithm
function generateRosterSchedule(startDate, endDate, availableResolvers) {
    const roster = [];
    const currentDate = new Date(startDate);
    const end = new Date(endDate);
    
    let resolverIndex = 0;
    const shifts = Object.keys(SHIFTS);
    
    while (currentDate <= end) {
        const dayOfWeek = currentDate.getDay();
        
        // Only schedule for working days (Tuesday to Saturday)
        if (WORKING_DAYS.includes(dayOfWeek)) {
            const dateStr = currentDate.toISOString().split('T')[0];
            
            // Get resolvers not on leave for this date
            const resolversOnLeave = leaveRequests
                .filter(leave => leave.date === dateStr)
                .map(leave => leave.resolverId);
            
            const availableForDay = availableResolvers.filter(r => !resolversOnLeave.includes(r.id));
            
            if (availableForDay.length > 0) {
                // Assign shifts for the day
                shifts.forEach(shift => {
                    const resolver = availableForDay[resolverIndex % availableForDay.length];
                    
                    roster.push({
                        date: dateStr,
                        dayOfWeek: currentDate.toLocaleDateString('en-US', { weekday: 'long' }),
                        resolverId: resolver.id,
                        resolverName: resolver.name,
                        tower: resolver.tower,
                        shift: shift,
                        shiftDetails: SHIFTS[shift]
                    });
                    
                    resolverIndex++;
                });
            }
        }
        
        currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return roster;
}

// Display generated roster
function displayRoster(roster) {
    const container = document.getElementById('roster-display');
    
    if (roster.length === 0) {
        container.innerHTML = '<div class="alert alert-warning"><i class="fas fa-exclamation-triangle"></i> No roster generated. Please add team members and try again.</div>';
        return;
    }
    
    // Group by date
    const rosterByDate = {};
    roster.forEach(entry => {
        if (!rosterByDate[entry.date]) {
            rosterByDate[entry.date] = [];
        }
        rosterByDate[entry.date].push(entry);
    });
    
    let html = '<div class="alert alert-success"><i class="fas fa-check"></i> Roster generated successfully with ' + roster.length + ' assignments!</div>';
    html += '<table class="table table-bordered table-hover roster-table"><thead class="table-dark"><tr><th>Date</th><th>Day</th><th>Morning Shift<br><small>8:00 AM - 5:00 PM</small></th><th>Afternoon Shift<br><small>12:00 PM - 9:00 PM</small></th></tr></thead><tbody>';
    
    Object.keys(rosterByDate).sort().forEach(date => {
        const entries = rosterByDate[date];
        const dateObj = new Date(date);
        const formattedDate = dateObj.toLocaleDateString();
        const dayOfWeek = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
        
        const morningShift = entries.find(e => e.shift === 'morning');
        const afternoonShift = entries.find(e => e.shift === 'afternoon');
        
        html += `
            <tr>
                <td><strong>${formattedDate}</strong></td>
                <td><span class="badge bg-info">${dayOfWeek}</span></td>
                <td>${morningShift ? 
                    `<div><i class="fas fa-user"></i> <strong>${morningShift.resolverName}</strong><br><span class="badge bg-primary shift-badge">${morningShift.tower}</span></div>` : 
                    '<span class="text-muted">No assignment</span>'}</td>
                <td>${afternoonShift ? 
                    `<div><i class="fas fa-user"></i> <strong>${afternoonShift.resolverName}</strong><br><span class="badge bg-primary shift-badge">${afternoonShift.tower}</span></div>` : 
                    '<span class="text-muted">No assignment</span>'}</td>
            </tr>
        `;
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

// Update statistics
function updateStats() {
    const totalResolvers = resolvers.length;
    const totalLeaves = leaveRequests.length;
    const activeDays = generatedRoster.length > 0 ? [...new Set(generatedRoster.map(r => r.date))].length : 0;
    
    document.getElementById('total-resolvers').textContent = totalResolvers;
    document.getElementById('active-days').textContent = activeDays;
    document.getElementById('total-leaves').textContent = totalLeaves;
}

// Export roster to CSV
function exportRoster() {
    if (generatedRoster.length === 0) {
        alert('Please generate a roster first');
        return;
    }
    
    let csvContent = 'Date,Day,Resolver Name,Tower,Shift,Shift Time\n';
    
    generatedRoster.forEach(entry => {
        const date = new Date(entry.date).toLocaleDateString();
        csvContent += `"${date}","${entry.dayOfWeek}","${entry.resolverName}","${entry.tower}","${entry.shiftDetails.name}","${entry.shiftDetails.display}"\n`;
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `team_roster_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    console.log('Roster exported to CSV');
}

// Print roster
function printRoster() {
    if (generatedRoster.length === 0) {
        alert('Please generate a roster first');
        return;
    }
    
    const printWindow = window.open('', '_blank');
    const rosterHTML = document.getElementById('roster-display').innerHTML;
    
    printWindow.document.write(`
        <html>
            <head>
                <title>Team Roster</title>
                <link href="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.0/css/bootstrap.min.css" rel="stylesheet">
                <style>
                    @media print {
                        body { print-color-adjust: exact; }
                        .table { font-size: 12px; }
                        .badge { font-size: 10px; }
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <h2 class="mb-4"><i class="fas fa-users-cog"></i> Team Roster</h2>
                    ${rosterHTML}
                    <div class="mt-4">
                        <p><strong>Generated on:</strong> ${new Date().toLocaleString()}</p>
                        <p><strong>Shift Timings:</strong></p>
                        <ul>
                            <li>Morning Shift: 8:00 AM - 5:00 PM</li>
                            <li>Afternoon Shift: 12:00 PM - 9:00 PM</li>
                        </ul>
                        <p><strong>Weekly Schedule:</strong> Tuesday to Saturday (Sunday & Monday are weekly offs)</p>
                    </div>
                </div>
            </body>
        </html>
    `);
    
    printWindow.document.close();
    printWindow.print();
}

// Add sample data for testing
function addSampleData() {
    const sampleResolvers = [
        { name: 'John Smith', tower: 'Application Support' },
        { name: 'Sarah Johnson', tower: 'Application Support' },
        { name: 'Mike Wilson', tower: 'Infrastructure' },
        { name: 'Lisa Chen', tower: 'Database' },
        { name: 'David Kumar', tower: 'Network' },
        { name: 'Amy Martinez', tower: 'Security' }
    ];
    
    sampleResolvers.forEach(resolver => {
        document.getElementById('resolver-name').value = resolver.name;
        document.getElementById('resolver-tower').value = resolver.tower;
        addResolver();
    });
    
    console.log('Sample data added successfully!');
}

// ==================== DYNAMIC TOWER MANAGEMENT ====================

// Update tower dropdowns with imported team data
function updateTowerDropdowns() {
    // Get unique towers from imported team members
    const uniqueTowers = [...new Set(resolvers.map(r => r.tower))].sort();
    
    // Update roster generation tower filter
    const towerFilter = document.getElementById('tower-filter');
    towerFilter.innerHTML = '<option value="">Select a Tower</option>';
    
    uniqueTowers.forEach(tower => {
        towerFilter.innerHTML += `<option value="${tower}">${tower}</option>`;
    });
    
    // Update leave management dropdown with same towers
    const leaveTowerOptions = uniqueTowers.map(tower => 
        `<option value="${tower}">${tower}</option>`
    ).join('');
    
    console.log('Tower dropdowns updated with', uniqueTowers.length, 'towers:', uniqueTowers);
}

// Handle tower selection and auto-generate roster
function onTowerSelected() {
    const selectedTower = document.getElementById('tower-filter').value;
    const startDate = document.getElementById('start-date').value;
    const endDate = document.getElementById('end-date').value;
    
    if (!selectedTower) {
        // Hide tower info if no tower selected
        document.getElementById('tower-info').style.display = 'none';
        return;
    }
    
    // Show tower information
    const towerMembers = resolvers.filter(r => r.tower === selectedTower);
    const membersPerShift = parseInt(document.getElementById('members-per-shift').value) || 2;
    
    document.getElementById('tower-info-text').innerHTML = `
        Selected: <strong>${selectedTower}</strong> | 
        Available Members: <strong>${towerMembers.length}</strong> | 
        Members per Shift: <strong>${membersPerShift}</strong>
    `;
    document.getElementById('tower-info').style.display = 'block';
    
    // Auto-generate roster if dates are set
    if (startDate && endDate) {
        console.log('Auto-generating roster for tower:', selectedTower);
        generateRoster();
    } else {
        // Update the roster display to show instruction
        document.getElementById('roster-display').innerHTML = `
            <div class="alert alert-warning">
                <i class="fas fa-calendar"></i> Please set start and end dates to generate roster for <strong>${selectedTower}</strong>
            </div>
        `;
    }
}

// Advanced roster generation with workload balancing and weekly off patterns
function generateRosterWithTeamCount(startDate, endDate, availableResolvers, membersPerShift) {
    const roster = [];
    const startDateObj = new Date(startDate);
    const endDateObj = new Date(endDate);
    
    // Assign working patterns to resolvers (split between two patterns)
    const resolversWithPatterns = assignWorkingPatterns(availableResolvers);
    
    console.log('Resolvers with patterns:', resolversWithPatterns.map(r => `${r.name}: ${r.workingPattern.name}`));
    
    // Track weekly workload for each resolver
    const weeklyWorkload = new Map();
    resolversWithPatterns.forEach(r => weeklyWorkload.set(r.id, new Map()));
    
    // Generate roster week by week to ensure 5 shifts per person
    let currentWeekStart = getWeekStart(startDateObj);
    
    while (currentWeekStart <= endDateObj) {
        const weekEnd = new Date(currentWeekStart);
        weekEnd.setDate(currentWeekStart.getDate() + 6);
        
        console.log(`Processing week: ${currentWeekStart.toDateString()} to ${weekEnd.toDateString()}`);
        
        // Reset weekly workload counters
        resolversWithPatterns.forEach(r => {
            const weekKey = getWeekKey(currentWeekStart);
            if (!weeklyWorkload.get(r.id).has(weekKey)) {
                weeklyWorkload.get(r.id).set(weekKey, 0);
            }
        });
        
        // Generate roster for this week
        const weekRoster = generateWeeklyRoster(
            currentWeekStart, 
            weekEnd, 
            resolversWithPatterns, 
            membersPerShift, 
            weeklyWorkload
        );
        
        roster.push(...weekRoster);
        
        // Move to next week
        currentWeekStart.setDate(currentWeekStart.getDate() + 7);
    }
    
    // Filter roster to only include dates within the requested range
    return roster.filter(entry => {
        const entryDate = new Date(entry.date);
        return entryDate >= startDateObj && entryDate <= endDateObj;
    });
}

// Assign working patterns to resolvers (split between Sun-Mon off and Sat-Sun off)
function assignWorkingPatterns(resolvers) {
    return resolvers.map((resolver, index) => {
        // Alternate between patterns, or use modulo for even distribution
        const patternKey = index % 2 === 0 ? 'pattern1' : 'pattern2';
        return {
            ...resolver,
            workingPattern: WORKING_PATTERNS[patternKey]
        };
    });
}

// Generate roster for a specific week ensuring 5 shifts per person
function generateWeeklyRoster(weekStart, weekEnd, resolversWithPatterns, membersPerShift, weeklyWorkload) {
    const weekRoster = [];
    const shifts = Object.keys(SHIFTS);
    const weekKey = getWeekKey(weekStart);
    
    // Create a list of all shifts needed for the week
    const allShiftsNeeded = [];
    const currentDate = new Date(weekStart);
    
    while (currentDate <= weekEnd) {
        const dayOfWeek = currentDate.getDay();
        const dateStr = currentDate.toISOString().split('T')[0];
        
        // Check if this is a working day for any pattern
        const isWorkingDay = Object.values(WORKING_PATTERNS).some(pattern => 
            pattern.workingDays.includes(dayOfWeek)
        );
        
        if (isWorkingDay) {
            shifts.forEach(shift => {
                for (let i = 0; i < membersPerShift; i++) {
                    allShiftsNeeded.push({
                        date: dateStr,
                        dayOfWeek: currentDate.toLocaleDateString('en-US', { weekday: 'long' }),
                        shift: shift,
                        shiftDetails: SHIFTS[shift],
                        dayOfWeekNum: dayOfWeek,
                        memberSlot: i + 1
                    });
                }
            });
        }
        
        currentDate.setDate(currentDate.getDate() + 1);
    }
    
    console.log(`Week ${weekKey}: ${allShiftsNeeded.length} shifts needed`);
    
    // Assign resolvers to shifts using intelligent scheduling
    for (const shiftSlot of allShiftsNeeded) {
        const availableResolvers = getAvailableResolvers(
            resolversWithPatterns,
            shiftSlot.date,
            shiftSlot.dayOfWeekNum,
            weeklyWorkload,
            weekKey,
            weekRoster,
            shiftSlot.shift
        );
        
        if (availableResolvers.length > 0) {
            // Select resolver with least workload this week
            const selectedResolver = availableResolvers.reduce((min, current) => 
                weeklyWorkload.get(current.id).get(weekKey) < weeklyWorkload.get(min.id).get(weekKey) 
                    ? current : min
            );
            
            // Assign the shift
            weekRoster.push({
                date: shiftSlot.date,
                dayOfWeek: shiftSlot.dayOfWeek,
                resolverId: selectedResolver.id,
                resolverName: selectedResolver.name,
                tower: selectedResolver.tower,
                shift: shiftSlot.shift,
                shiftDetails: shiftSlot.shiftDetails,
                memberNumber: shiftSlot.memberSlot,
                totalMembers: membersPerShift,
                workingPattern: selectedResolver.workingPattern.name
            });
            
            // Update workload counter
            weeklyWorkload.get(selectedResolver.id).set(weekKey, 
                weeklyWorkload.get(selectedResolver.id).get(weekKey) + 1
            );
        }
    }
    
    // Log weekly workload distribution
    console.log('Weekly workload distribution:');
    resolversWithPatterns.forEach(r => {
        const workload = weeklyWorkload.get(r.id).get(weekKey) || 0;
        console.log(`  ${r.name} (${r.workingPattern.name}): ${workload} shifts`);
    });
    
    return weekRoster;
}

// Get available resolvers for a specific shift, preventing duplicates and respecting working patterns
function getAvailableResolvers(resolversWithPatterns, date, dayOfWeekNum, weeklyWorkload, weekKey, weekRoster, shift) {
    return resolversWithPatterns.filter(resolver => {
        // Check if resolver's working pattern allows working on this day
        if (!resolver.workingPattern.workingDays.includes(dayOfWeekNum)) {
            return false;
        }
        
        // Check if resolver is on leave this day
        const isOnLeave = leaveRequests.some(leave => 
            leave.resolverId === resolver.id && leave.date === date
        );
        if (isOnLeave) {
            return false;
        }
        
        // CRITICAL FIX 1: Check if resolver already assigned to ANY shift on this date 
        // (prevents double shifts - morning + afternoon on same day)
        const alreadyAssignedToday = weekRoster.some(entry => 
            entry.resolverId === resolver.id && 
            entry.date === date
        );
        if (alreadyAssignedToday) {
            console.log(`❌ ${resolver.name} already assigned to a shift on ${date}, preventing double shift`);
            return false;
        }
        
        // CRITICAL FIX 2: Additional check - count how many times resolver is assigned to this specific shift on this date
        const timesAssignedToThisShift = weekRoster.filter(entry => 
            entry.resolverId === resolver.id && 
            entry.date === date && 
            entry.shift === shift
        ).length;
        
        if (timesAssignedToThisShift > 0) {
            console.log(`❌ ${resolver.name} already assigned ${timesAssignedToThisShift} time(s) to ${shift} shift on ${date}`);
            return false;
        }
        
        // Check if resolver has already worked 5 shifts this week
        const currentWorkload = weeklyWorkload.get(resolver.id).get(weekKey) || 0;
        if (currentWorkload >= 5) {
            return false;
        }
        
        console.log(`✅ ${resolver.name} available for ${shift} shift on ${date}`);
        return true;
    });
}

// Helper functions
function getWeekStart(date) {
    const weekStart = new Date(date);
    const day = weekStart.getDay();
    const diff = weekStart.getDate() - day; // First day is Sunday (0)
    weekStart.setDate(diff);
    weekStart.setHours(0, 0, 0, 0);
    return weekStart;
}

function getWeekKey(weekStart) {
    return `${weekStart.getFullYear()}-W${Math.ceil((weekStart.getDate()) / 7)}`;
}

// Enhanced display function for multiple members per shift
function displayRosterWithMultipleMembers(roster) {
    const container = document.getElementById('roster-display');
    
    if (roster.length === 0) {
        container.innerHTML = '<div class="alert alert-warning"><i class="fas fa-exclamation-triangle"></i> No roster generated. Please add team members and try again.</div>';
        return;
    }
    
    // Group by date and shift
    const rosterByDateAndShift = {};
    roster.forEach(entry => {
        const key = `${entry.date}_${entry.shift}`;
        if (!rosterByDateAndShift[key]) {
            rosterByDateAndShift[key] = {
                date: entry.date,
                dayOfWeek: entry.dayOfWeek,
                shift: entry.shift,
                shiftDetails: entry.shiftDetails,
                members: []
            };
        }
        rosterByDateAndShift[key].members.push(entry);
    });
    
    // Group by date for display
    const rosterByDate = {};
    Object.values(rosterByDateAndShift).forEach(entry => {
        if (!rosterByDate[entry.date]) {
            rosterByDate[entry.date] = {
                date: entry.date,
                dayOfWeek: entry.dayOfWeek,
                morning: null,
                afternoon: null
            };
        }
        rosterByDate[entry.date][entry.shift] = entry;
    });
    
    const totalAssignments = roster.length;
    const uniqueDays = Object.keys(rosterByDate).length;
    
    let html = `<div class="alert alert-success"><i class="fas fa-check"></i> Roster generated successfully with ${totalAssignments} assignments across ${uniqueDays} days!</div>`;
    html += '<table class="table table-bordered table-hover roster-table"><thead class="table-dark"><tr><th>Date</th><th>Day</th><th>Morning Shift<br><small>8:00 AM - 5:00 PM</small></th><th>Afternoon Shift<br><small>12:00 PM - 9:00 PM</small></th></tr></thead><tbody>';
    
    Object.keys(rosterByDate).sort().forEach(date => {
        const dayData = rosterByDate[date];
        const dateObj = new Date(date);
        const formattedDate = dateObj.toLocaleDateString();
        const dayOfWeek = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
        
        const morningShift = dayData.morning;
        const afternoonShift = dayData.afternoon;
        
        html += `
            <tr>
                <td><strong>${formattedDate}</strong></td>
                <td><span class="badge bg-info">${dayOfWeek}</span></td>
                <td>${morningShift ? 
                    morningShift.members.map((member, idx) => 
                        `<div class="mb-1">
                            <i class="fas fa-user"></i> <strong>${member.resolverName}</strong> 
                            <span class="badge bg-primary shift-badge">#${idx + 1}</span>
                            <span class="badge bg-secondary shift-badge ms-1" title="Working Pattern">${member.workingPattern || 'N/A'}</span>
                        </div>`
                    ).join('') : 
                    '<span class="text-muted">No assignment</span>'}
                </td>
                <td>${afternoonShift ? 
                    afternoonShift.members.map((member, idx) => 
                        `<div class="mb-1">
                            <i class="fas fa-user"></i> <strong>${member.resolverName}</strong> 
                            <span class="badge bg-primary shift-badge">#${idx + 1}</span>
                            <span class="badge bg-secondary shift-badge ms-1" title="Working Pattern">${member.workingPattern || 'N/A'}</span>
                        </div>`
                    ).join('') : 
                    '<span class="text-muted">No assignment</span>'}
                </td>
            </tr>
        `;
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

// Console helper message
console.log('🎯 Team Roster System Loaded!');
console.log('📝 Use addSampleData() in console to add test data');
console.log('🔧 All functions available: addResolver(), generateRoster(), etc.'); 
console.log('🏢 Dynamic towers and auto-generation enabled!');
