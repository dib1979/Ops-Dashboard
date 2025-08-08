// Associate's Productivity Analysis System - JavaScript

// Productivity Constants
const PRODUCTIVITY_CONSTANTS = {
    TARGET_MONTHLY_HOURS: 160, // 5 days × 8 hours × 20 days
    OSMOSYS_INCIDENT_MINUTES: 60,
    USER_INCIDENT_MINUTES: 90,
    WORKING_DAYS_PER_MONTH: 20,
    HOURS_PER_DAY: 8
};

// Data structures
let analysisData = null;
let filteredData = null;
let productivityMetrics = null;
let utilizationChart = null;
let trendChart = null;

// Initialize page when loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeProductivityPage();
});

// Initialize the productivity analysis page
function initializeProductivityPage() {
    console.log('🎯 Associate Productivity Analysis System Loaded!');
    console.log('📊 Ready to import Analysis.csv data for productivity calculations');
    
    // Check if data was already uploaded in main dashboard
    checkForExistingData();
    
    // Set current month as default
    setDefaultMonthFilter();
}

// Check for existing data from main dashboard
function checkForExistingData() {
    // Try to access data from localStorage or sessionStorage where main dashboard might store it
    const storedData = localStorage.getItem('ops360-csv-data') || sessionStorage.getItem('ops360-csv-data');
    
    if (storedData) {
        try {
            const parsedData = JSON.parse(storedData);
            console.log('✅ Found existing CSV data from main dashboard!');
            
            // Process the existing data
            analysisData = parsedData;
            processAnalysisData();
            
            // Hide the upload section and show success message
            const uploadSection = document.querySelector('.row:has(#csv-file)');
            if (uploadSection) {
                uploadSection.style.display = 'none';
            }
            
            // Show success message
            showDataLoadedMessage();
            
            return true;
        } catch (error) {
            console.log('⚠️ Error parsing stored data:', error);
        }
    }
    
    // If no stored data found, try to access the global csvData variable from main dashboard
    if (window.parent && window.parent.csvData && window.parent.csvData.length > 0) {
        console.log('✅ Found CSV data from parent window!');
        analysisData = window.parent.csvData;
        processAnalysisData();
        showDataLoadedMessage();
        return true;
    }
    
    // Check if we're in the same window and csvData exists
    if (typeof window.csvData !== 'undefined' && window.csvData && window.csvData.length > 0) {
        console.log('✅ Found CSV data in current window!');
        analysisData = window.csvData;
        processAnalysisData();
        showDataLoadedMessage();
        return true;
    }
    
    console.log('📊 No existing data found. Please upload Analysis.csv file.');
    return false;
}

function showDataLoadedMessage() {
    const uploadInput = document.getElementById('csv-file');
    if (uploadInput && uploadInput.parentNode) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'alert alert-success mt-2';
        messageDiv.innerHTML = `
            <i class="fas fa-check-circle"></i> 
            <strong>Data Loaded Successfully!</strong> 
            Analysis.csv data is available (${analysisData ? analysisData.length : 0} records).
            <br><small>Select a tower and month to view productivity metrics.</small>
        `;
        
        // Replace the upload form text
        const formText = uploadInput.parentNode.querySelector('.form-text');
        if (formText) {
            formText.style.display = 'none';
        }
        
        uploadInput.parentNode.appendChild(messageDiv);
        uploadInput.style.display = 'none';
    }
}

// Set default month filter (start with All Months selected)
function setDefaultMonthFilter() {
    const monthFilter = document.getElementById('month-filter');
    
    // Start with All Months selected by default
    monthFilter.innerHTML = '<option value="" selected>All Months</option>';
    
    // Generate last 12 months (but don't pre-select any)
    const currentDate = new Date();
    for (let i = 0; i < 12; i++) {
        const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
        const monthValue = date.toISOString().slice(0, 7);
        const monthDisplay = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
        
        monthFilter.innerHTML += `<option value="${monthValue}">${monthDisplay}</option>`;
    }
    
    console.log('📅 Month filter initialized with "All Months" selected');
}

// Filter by tower (called from HTML)
function filterByTower() {
    console.log('🏢 Tower filter changed');
    generateProductivityAnalysis();
}

// Filter by month (called from HTML)
function filterByMonth() {
    console.log('📅 Month filter changed');
    generateProductivityAnalysis();
}

// Handle CSV file upload for productivity analysis (called from HTML)
function handleCSVUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const statusDiv = document.getElementById('csv-status');
    statusDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-spinner fa-spin"></i> Processing Analysis.csv for productivity calculations...</div>';
    
    Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: function(results) {
            if (results.errors.length > 0) {
                statusDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-exclamation-triangle"></i> Error parsing CSV: ' + results.errors[0].message + '</div>';
                return;
            }
            
            analysisData = results.data;
            console.log('📈 Analysis CSV loaded:', analysisData.length, 'records');
            
            // Validate required columns for productivity analysis (flexible column names)
            if (analysisData.length > 0) {
                const firstRow = analysisData[0];
                const availableColumns = Object.keys(firstRow);
                
                console.log('📋 Available columns in CSV:', availableColumns);
                
                // Check for required columns
                const resolverColumn = findColumnName(availableColumns, ['resolved_by_name', 'resolver_name', 'resolved_by', 'assignee']);
                const towerColumn = findColumnName(availableColumns, ['tower_name', 'tower', 'category', 'team']);
                const typeColumn = findColumnName(availableColumns, ['incident_type', 'type', 'category', 'classification']);
                const monthColumn = findColumnName(availableColumns, ['month', 'month_year', 'period', 'reporting_month']); 
                const timeColumn = findColumnName(availableColumns, ['time', 'hours', 'duration', 'time_spent', 'actual_time']);
                const bemUserColumn = findColumnName(availableColumns, ['bem_user', 'user_type', 'bem_type', 'user_category']); 
                
                const missingColumns = [];
                if (!resolverColumn) missingColumns.push('resolver name (resolved_by_name, resolver_name, etc.)');
                if (!towerColumn) missingColumns.push('tower name (tower_name, tower, etc.)');
                if (!monthColumn) missingColumns.push('month column (month, month_year, etc.)');
                if (!timeColumn) missingColumns.push('time column (time, hours, duration, etc.)');
                
                if (missingColumns.length > 0) {
                    statusDiv.innerHTML = `
                        <div class="alert alert-warning">
                            <i class="fas fa-exclamation-triangle"></i> Missing required columns: ${missingColumns.join(', ')}<br>
                            <strong>Available columns:</strong> ${availableColumns.join(', ')}<br>
                            <small>Please ensure your CSV has columns for resolver name, tower/team, incident type, and date.</small>
                        </div>`;
                    return;
                }
                
                // Store the actual column names found
                window.csvColumnMapping = {
                    resolverColumn,
                    towerColumn, 
                    typeColumn,
                    monthColumn,
                    timeColumn,
                    bemUserColumn
                };
                
                console.log('✅ Column mapping:', window.csvColumnMapping);
            }
            
            // Process and analyze data
            processAnalysisData();
            
            // Show success message
            statusDiv.innerHTML = `
                <div class="alert alert-success">
                    <i class="fas fa-check"></i> 
                    <strong>Analysis CSV Processed</strong><br>
                    📄 Total Records: ${analysisData.length}<br>
                    ✅ Ready for productivity analysis
                </div>
            `;
            
            // Update tower dropdown
            updateTowerDropdown();
            
            // Generate initial analysis
            generateProductivityAnalysis();
        },
        error: function(error) {
            statusDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-exclamation-triangle"></i> Error reading file: ' + error.message + '</div>';
        }
    });
}

// Helper function to find column name from possible variations
function findColumnName(availableColumns, possibleNames) {
    for (const possible of possibleNames) {
        // Check exact match (case insensitive)
        const exactMatch = availableColumns.find(col => col.toLowerCase() === possible.toLowerCase());
        if (exactMatch) return exactMatch;
        
        // Check partial match
        const partialMatch = availableColumns.find(col => 
            col.toLowerCase().includes(possible.toLowerCase()) || 
            possible.toLowerCase().includes(col.toLowerCase())
        );
        if (partialMatch) return partialMatch;
    }
    return null;
}

// Process productivity analysis data
function processAnalysisData() {
    if (!analysisData || !window.csvColumnMapping) return;
    
    const { resolverColumn, towerColumn, typeColumn, monthColumn, timeColumn, bemUserColumn } = window.csvColumnMapping;
    
    // Clean and standardize data using the actual column names
    analysisData = analysisData.map(row => {
        const rawTime = row[timeColumn];
        const actualHours = parseTime(rawTime); // Parse actual time from CSV
        const rawMonth = row[monthColumn]; // Use Month column directly
        const rawBemUser = row[bemUserColumn]; // Use bem_user for Osmosys vs User classification
        
        return {
            resolverName: (row[resolverColumn] || '').trim(),
            towerName: (row[towerColumn] || '').trim(),
            incidentType: (row[typeColumn] || '').trim().toLowerCase(),
            rawTime: rawTime, // Keep original time for debugging
            actualHours: actualHours, // Use actual time from CSV
            rawMonth: rawMonth, // Keep original month for debugging
            month: rawMonth ? rawMonth.toString().trim() : '', // Use Month column directly
            bemUser: rawBemUser ? rawBemUser.toString().trim().toLowerCase() : '', // For Osmosys vs User classification
            rawBemUser: rawBemUser // Keep original for debugging
        };
    });
    
    console.log('📊 Processed', analysisData.length, 'records for productivity analysis');
}

// Parse time from various formats (handles minutes, hours, decimals)
function parseTime(timeValue) {
    if (!timeValue) return 0;
    
    const timeStr = timeValue.toString().trim();
    if (!timeStr || timeStr === '' || timeStr === 'null' || timeStr === 'undefined') return 0;
    
    // Try to parse as number (could be minutes or hours)
    const numValue = parseFloat(timeStr);
    if (!isNaN(numValue)) {
        // If value is very small (< 24), assume it's hours. Otherwise assume minutes.
        if (numValue < 24) {
            return numValue; // Already in hours
        } else {
            return numValue / 60; // Convert minutes to hours
        }
    }
    
    // Try to parse time formats like "1h 30m", "90m", "1.5h"
    const hourMatch = timeStr.match(/(\d+(?:\.\d+)?)\s*h/i);
    const minMatch = timeStr.match(/(\d+)\s*m/i);
    
    let hours = 0;
    if (hourMatch) hours += parseFloat(hourMatch[1]);
    if (minMatch) hours += parseFloat(minMatch[1]) / 60;
    
    return hours > 0 ? hours : 0;
}

// Update tower dropdown with available towers from data
function updateTowerDropdown() {
    if (!analysisData) return;
    
    const towers = [...new Set(analysisData
        .map(row => row.towerName)
        .filter(tower => tower && tower.trim() !== '')
    )].sort();
    
    const towerFilter = document.getElementById('tower-filter');
    towerFilter.innerHTML = '<option value="">All Towers</option>';
    
    towers.forEach(tower => {
        towerFilter.innerHTML += `<option value="${tower}">${tower}</option>`;
    });
    
    console.log('🏢 Tower dropdown updated with', towers.length, 'towers');
}

// Generate productivity analysis based on current filters
function generateProductivityAnalysis() {
    if (!analysisData || analysisData.length === 0) {
        console.log('⚠️ No data available for productivity analysis');
        resetProductivityDisplay();
        return;
    }
    
    const selectedTower = document.getElementById('tower-filter').value;
    const selectedMonth = document.getElementById('month-filter').value;
    
    console.log('📊 Generating analysis for:', { tower: selectedTower || 'All', month: selectedMonth || 'All' });
    
    // Filter data based on selections
    let filteredData = analysisData;
    
    if (selectedTower) {
        filteredData = filteredData.filter(row => row.towerName === selectedTower);
    }
    
    if (selectedMonth) {
        filteredData = filteredData.filter(row => row.month.startsWith(selectedMonth));
    }
    
    console.log('📈 Filtered data:', filteredData.length, 'records');
    
    if (filteredData.length === 0) {
        resetProductivityDisplay();
        return;
    }
    
    // Calculate productivity metrics
    const metrics = calculateProductivityMetrics(filteredData);
    
    // Update UI with metrics
    updateProductivityUI(metrics);
}

// Calculate productivity metrics from filtered data
function calculateProductivityMetrics(data) {
    const resolverMetrics = {};
    
    // Process each record
    data.forEach(row => {
        const resolver = row.resolverName;
        const hours = row.actualHours;
        const month = row.month;
        
        // Initialize resolver metrics
        if (!resolverMetrics[resolver]) {
            resolverMetrics[resolver] = {
                totalHours: 0,
                incidentCount: 0,
                towers: new Set(),
                months: new Set()
            };
        }
        
        // Update metrics
        resolverMetrics[resolver].totalHours += hours;
        resolverMetrics[resolver].incidentCount += 1;
        resolverMetrics[resolver].towers.add(row.towerName);
        resolverMetrics[resolver].months.add(month);
    });
    
    // Calculate utilization for each resolver
    const resolverList = Object.keys(resolverMetrics).map(resolver => {
        const metrics = resolverMetrics[resolver];
        const targetHours = PRODUCTIVITY_CONSTANTS.TARGET_MONTHLY_HOURS;
        const utilization = (metrics.totalHours / targetHours) * 100;
        
        return {
            name: resolver,
            totalHours: Math.round(metrics.totalHours * 10) / 10,
            incidentCount: metrics.incidentCount,
            utilization: Math.round(utilization),
            status: getUtilizationStatus(utilization),
            excess: Math.round((metrics.totalHours - targetHours) * 10) / 10,
            towers: Array.from(metrics.towers),
            months: Array.from(metrics.months)
        };
    }).sort((a, b) => b.utilization - a.utilization);
    
    // Calculate summary statistics
    const totalResolvers = resolverList.length;
    const avgUtilization = resolverList.reduce((sum, r) => sum + r.utilization, 0) / totalResolvers;
    const overutilized = resolverList.filter(r => r.utilization > 100).length;
    const underutilized = resolverList.filter(r => r.utilization < 80).length;
    
    return {
        resolvers: resolverList,
        summary: {
            totalResolvers,
            avgUtilization: Math.round(avgUtilization),
            overutilized,
            underutilized,
            totalIncidents: data.length,
            totalHours: Math.round(data.reduce((sum, row) => sum + row.actualHours, 0))
        }
    };
}

// Get utilization status based on percentage
function getUtilizationStatus(utilization) {
    if (utilization < 60) return { class: 'danger', text: 'Critical Low' };
    if (utilization < 80) return { class: 'warning', text: 'Underutilized' };
    if (utilization <= 100) return { class: 'success', text: 'Optimal' };
    if (utilization <= 120) return { class: 'warning', text: 'Overutilized' };
    return { class: 'danger', text: 'Overworked' };
}

// Update productivity UI with calculated metrics
function updateProductivityUI(metrics) {
    // Update summary cards
    document.getElementById('total-associates').textContent = metrics.summary.totalResolvers;
    document.getElementById('avg-utilization').textContent = metrics.summary.avgUtilization + '%';
    document.getElementById('overutilized-count').textContent = metrics.summary.overutilized;
    document.getElementById('underutilized-count').textContent = metrics.summary.underutilized;
    
    // Update productivity table
    updateProductivityTable(metrics.resolvers);
}

// Update productivity table with resolver data
function updateProductivityTable(resolvers) {
    const tableBody = document.getElementById('productivity-table-body');
    if (!tableBody) return;
    
    if (resolvers.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-muted py-4">
                    <i class="fas fa-info-circle"></i> No data available for selected filters
                </td>
            </tr>
        `;
        return;
    }
    
    tableBody.innerHTML = resolvers.map(resolver => `
        <tr>
            <td><strong>${resolver.name}</strong></td>
            <td>${resolver.incidentCount}</td>
            <td>${resolver.totalHours}h</td>
            <td>${PRODUCTIVITY_CONSTANTS.TARGET_MONTHLY_HOURS}h</td>
            <td>${resolver.utilization}%</td>
            <td><span class="badge bg-${resolver.status.class}">${resolver.status.text}</span></td>
            <td class="${resolver.excess >= 0 ? 'text-danger' : 'text-success'}">
                <strong>${resolver.excess >= 0 ? '+' : ''}${resolver.excess}h</strong>
            </td>
        </tr>
    `).join('');
}

// Reset productivity display when no data
function resetProductivityDisplay() {
    document.getElementById('total-associates').textContent = '0';
    document.getElementById('avg-utilization').textContent = '0%';
    document.getElementById('overutilized-count').textContent = '0';
    document.getElementById('underutilized-count').textContent = '0';
    
    const tableBody = document.getElementById('productivity-table-body');
    if (tableBody) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-muted py-4">
                    <i class="fas fa-info-circle"></i> Please upload CSV data and select filters to view productivity metrics
                </td>
            </tr>
        `;
    }
}
