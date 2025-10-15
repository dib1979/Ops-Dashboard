// CSAT Dashboard - Customer Satisfaction & NPS Analytics
class CSATDashboard {
    constructor() {
        this.rawData = [];
        this.filteredData = [];
        this.currentFilters = {
            cycle: '',
            phase: '',
            account: ''
        };
        
        // Define trigger phases in order - matching Excel format
        this.triggerPhases = [
            'Jan_F2', 'Feb_F1', 'Feb_F2', 'Mar_F1', 'Mar_F2', 'Apr_F1', 
            'Apr_F2', 'May_F1', 'May_F2', 'Jun_F1', 'Jun_F2', 'July-F1',
            'July-F2', 'Aug_F1', 'Aug_F2', 'Sep_F1', 'Sep_F2', 'Oct_F1',
            'Oct_F2', 'Nov_F1', 'Nov_F2', 'Dec_F1'
        ];
        
        // Define cycle mappings - matching Excel format
        this.cycleMapping = {
            'H1-25': ['Jan_F2', 'Feb_F1', 'Feb_F2', 'Mar_F1', 'Mar_F2', 'Apr_F1', 'Apr_F2', 'May_F1', 'May_F2', 'Jun_F1', 'Jun_F2'],
            'H2-25': ['July-F1', 'July-F2', 'Aug_F1', 'Aug_F2', 'Sep_F1', 'Sep_F2', 'Oct_F1', 'Oct_F2', 'Nov_F1', 'Nov_F2', 'Dec_F1']
        };
    }

    // File handling methods
    async processExcelFile(file) {
        this.showProgress(10, 'Reading Excel file...');
        
        try {
            const arrayBuffer = await file.arrayBuffer();
            const workbook = XLSX.read(arrayBuffer, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            
            this.showProgress(30, 'Parsing data...');
            
            // Convert to JSON
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            
            if (jsonData.length < 2) {
                throw new Error('Excel file must contain at least a header row and one data row');
            }
            
            // Get headers and normalize them
            const headers = jsonData[0].map(h => String(h).trim());
            console.log('Excel headers found:', headers);
            
            // Find required columns
            const columnMap = this.mapColumns(headers);
            
            this.showProgress(50, 'Processing survey data...');
            
            // Process data rows
            this.rawData = [];
            for (let i = 1; i < jsonData.length; i++) {
                const row = jsonData[i];
                if (this.isValidRow(row, columnMap)) {
                    const processedRow = this.processRow(row, columnMap, i);
                    if (processedRow) {
                        this.rawData.push(processedRow);
                    }
                }
            }
            
            if (this.rawData.length === 0) {
                throw new Error('No valid data rows found in the Excel file');
            }
            
            this.showProgress(70, 'Calculating NPS scores...');
            
            // Calculate NPS scores for each row
            this.calculateNPSScores();
            
            this.showProgress(90, 'Generating visualizations...');
            
            // Initialize filtered data
            this.filteredData = [...this.rawData];
            
            // Populate filter dropdowns
            this.populateFilters();
            
            // Generate dashboard
            this.generateDashboard();
            
            this.showProgress(100, 'Dashboard ready!');
            
            // Show dashboard
            document.getElementById('dashboardContent').style.display = 'block';
            
            setTimeout(() => {
                document.getElementById('progressContainer').style.display = 'none';
            }, 1000);
            
        } catch (error) {
            console.error('Error processing Excel file:', error);
            alert('Error processing file: ' + error.message);
            this.hideProgress();
        }
    }

    mapColumns(headers) {
        const columnMap = {};
        const requiredColumns = [
            'trigger_phase', 'cycle', 'parent_account_name', 'esa_project_name', 
            '2025_pdl', 'survey_initiated', 'response_received', 'detractor', 
            'passive', 'promoter'
        ];
        
        // Flexible column mapping
        headers.forEach((header, index) => {
            const normalizedHeader = header.toLowerCase().replace(/[^a-z0-9]/g, '_');
            
            if (normalizedHeader.includes('trigger') && normalizedHeader.includes('phase')) {
                columnMap.trigger_phase = index;
            } else if (normalizedHeader.includes('cycle')) {
                columnMap.cycle = index;
            } else if (normalizedHeader.includes('parent') && normalizedHeader.includes('account')) {
                columnMap.parent_account_name = index;
            } else if (normalizedHeader.includes('esa') && normalizedHeader.includes('project')) {
                columnMap.esa_project_name = index;
            } else if (normalizedHeader.includes('2025') && normalizedHeader.includes('pdl')) {
                columnMap['2025_pdl'] = index;
            } else if (normalizedHeader.includes('survey') && normalizedHeader.includes('initiated')) {
                columnMap.survey_initiated = index;
            } else if (normalizedHeader.includes('response') && normalizedHeader.includes('received')) {
                columnMap.response_received = index;
            } else if (normalizedHeader.includes('detractor')) {
                columnMap.detractor = index;
            } else if (normalizedHeader.includes('passive')) {
                columnMap.passive = index;
            } else if (normalizedHeader.includes('promoter')) {
                columnMap.promoter = index;
            }
        });
        
        // Validate required columns
        const missingColumns = requiredColumns.filter(col => columnMap[col] === undefined);
        if (missingColumns.length > 0) {
            throw new Error(`Missing required columns: ${missingColumns.join(', ')}\nAvailable columns: ${headers.join(', ')}`);
        }
        
        console.log('Column mapping:', columnMap);
        return columnMap;
    }

    isValidRow(row, columnMap) {
        // Check if row has basic required data and is not empty
        if (!row || row.length === 0) return false;
        
        const triggerPhase = row[columnMap.trigger_phase];
        const parentAccount = row[columnMap.parent_account_name];
        
        // More lenient validation - just check if core fields exist and are not completely empty
        return triggerPhase !== null && triggerPhase !== undefined && String(triggerPhase).trim() !== '' &&
               parentAccount !== null && parentAccount !== undefined && String(parentAccount).trim() !== '';
    }

    processRow(row, columnMap, rowIndex) {
        try {
            const processedRow = {
                rowIndex: rowIndex,
                triggerPhase: String(row[columnMap.trigger_phase] || '').trim(),
                cycle: String(row[columnMap.cycle] || '').trim(),
                parentAccount: String(row[columnMap.parent_account_name] || '').trim(),
                esaProject: String(row[columnMap.esa_project_name] || '').trim(),
                pdl2025: String(row[columnMap['2025_pdl']] || '').trim(),
                surveyInitiated: this.parseBoolean(row[columnMap.survey_initiated]),
                responseReceived: this.parseResponse(row[columnMap.response_received]),
                detractor: this.parseBoolean(row[columnMap.detractor]),
                passive: this.parseBoolean(row[columnMap.passive]),
                promoter: this.parseBoolean(row[columnMap.promoter]),
                npsScore: 0 // Will be calculated later
            };
            
            // More flexible trigger phase validation - allow variations
            const normalizedPhase = processedRow.triggerPhase.replace(/[^a-zA-Z0-9]/g, '_');
            const validPhase = this.triggerPhases.find(phase => 
                phase === processedRow.triggerPhase || 
                phase.replace(/[^a-zA-Z0-9]/g, '_') === normalizedPhase
            );
            
            if (!validPhase) {
                console.warn(`Invalid trigger phase: ${processedRow.triggerPhase} at row ${rowIndex}`);
                // Don't return null, just use the original phase - be more permissive
                console.log('Allowing non-standard trigger phase for data completeness');
            } else {
                processedRow.triggerPhase = validPhase; // Normalize to standard format
            }
            
            // Auto-determine cycle if not provided
            if (!processedRow.cycle) {
                processedRow.cycle = this.determineCycle(processedRow.triggerPhase);
            }
            
            return processedRow;
            
        } catch (error) {
            console.error(`Error processing row ${rowIndex}:`, error);
            return null;
        }
    }

    parseBoolean(value) {
        if (value === null || value === undefined || value === '') {
            return null; // Blank
        }
        // Handle various formats of 1/true
        const stringValue = String(value).toLowerCase().trim();
        if (value === 1 || value === '1' || value === true || 
            stringValue === 'true' || stringValue === '1' || stringValue === 'yes') {
            return true;
        }
        // Handle various formats of 0/false
        if (value === 0 || value === '0' || value === false || 
            stringValue === 'false' || stringValue === '0' || stringValue === 'no') {
            return false;
        }
        return false; // Default to false for unrecognized values
    }

    parseResponse(value) {
        if (value === null || value === undefined || value === '') {
            return null; // Blank - survey yet to be received
        }
        // Handle various formats of 1/received
        const stringValue = String(value).toLowerCase().trim();
        if (value === 1 || value === '1' || 
            stringValue === '1' || stringValue === 'yes' || stringValue === 'received') {
            return true; // Response received
        }
        // Handle various formats of 0/not received
        if (value === 0 || value === '0' || 
            stringValue === '0' || stringValue === 'no' || stringValue === 'not received') {
            return false; // No response
        }
        return false; // Default to false
    }

    determineCycle(triggerPhase) {
        if (this.cycleMapping['H1-25'].includes(triggerPhase)) {
            return 'H1-25';
        } else if (this.cycleMapping['H2-25'].includes(triggerPhase)) {
            return 'H2-25';
        }
        return 'Unknown';
    }

    calculateNPSScores() {
        // Calculate individual NPS scores for records with responses
        this.rawData.forEach(record => {
            if (record.responseReceived === true) {
                let score = 0;
                if (record.promoter === true) score = 100;
                else if (record.passive === true) score = 0;
                else if (record.detractor === true) score = -100;
                record.npsScore = score;
            } else {
                record.npsScore = null; // No response, no score
            }
        });
    }

    // Dashboard generation methods
    generateDashboard() {
        this.updateSummaryCards();
        this.generateCharts();
        this.populatePDLScorecard();
        this.populateDataTable();
    }

    updateSummaryCards() {
        const data = this.filteredData;
        
        // Calculate summary metrics using SUM - Survey Initiated is summation of 1's in Survey Initiated Column
        const totalSurveys = data.reduce((sum, d) => sum + (d.surveyInitiated === true ? 1 : 0), 0);
        const totalResponses = data.reduce((sum, d) => sum + (d.responseReceived === true ? 1 : 0), 0);
        const promoters = data.reduce((sum, d) => sum + (d.promoter === true ? 1 : 0), 0);
        const passives = data.reduce((sum, d) => sum + (d.passive === true ? 1 : 0), 0);
        const detractors = data.reduce((sum, d) => sum + (d.detractor === true ? 1 : 0), 0);
        
        // Response rate calculation
        const responseRate = totalSurveys > 0 ? Math.round((totalResponses / totalSurveys) * 100) : 0;
        
        // Overall NPS Score using exact formula: ((Promoter Count/Response Received Count) - (Detractor Count/Response Received Count)) * 100
        const npsScore = totalResponses > 0 ? 
            Math.round(((promoters / totalResponses) - (detractors / totalResponses)) * 100) : 0;
        
        // Update UI with counts
        document.getElementById('totalSurveys').textContent = totalSurveys.toLocaleString();
        document.getElementById('responseRate').textContent = responseRate + '%';
        document.getElementById('promoterCount').textContent = promoters.toLocaleString();
        document.getElementById('passiveCount').textContent = passives.toLocaleString();
        document.getElementById('detractorCount').textContent = detractors.toLocaleString();
        
        const npsElement = document.getElementById('overallNPS');
        npsElement.textContent = npsScore;
        npsElement.className = 'nps-score ' + this.getNPSClass(npsScore);
        
        // Debug logging to verify counts
        console.log('=== CSAT Summary Calculations ===');
        console.log('- Filtered Data Count:', data.length);
        console.log('- Total Surveys Initiated (1s):', totalSurveys);
        console.log('- Total Responses Received:', totalResponses);
        console.log('- Promoters:', promoters);
        console.log('- Passives:', passives);
        console.log('- Detractors:', detractors);
        console.log('- Response Rate:', responseRate + '%');
        console.log('- NPS Score:', npsScore);
        
        // Additional debugging for survey initiated values
        const surveyInitiatedValues = data.map(d => d.surveyInitiated);
        const uniqueValues = [...new Set(surveyInitiatedValues)];
        console.log('- Unique Survey Initiated values:', uniqueValues);
        console.log('- Survey Initiated breakdown:', {
            'true': surveyInitiatedValues.filter(v => v === true).length,
            'false': surveyInitiatedValues.filter(v => v === false).length,
            'null': surveyInitiatedValues.filter(v => v === null).length
        });
    }

    getNPSClass(score) {
        if (score >= 70) return 'nps-excellent';
        if (score >= 50) return 'nps-good';
        if (score >= 0) return 'nps-poor';
        return 'nps-bad';
    }

    generateCharts() {
        this.generateNPSTrendChart();
    }



    generateNPSTrendChart() {
        // Hardcode ALL 24 trigger phases to match Excel format
        const allPhases = [
            'Jan_F2', 'Feb_F1', 'Feb_F2', 'Mar_F1', 'Mar_F2', 'Apr_F1', 
            'Apr_F2', 'May_F1', 'May_F2', 'Jun_F1', 'Jun_F2', 'July-F1',
            'July-F2', 'Aug_F1', 'Aug_F2', 'Sep_F1', 'Sep_F2', 'Oct_F1',
            'Oct_F2', 'Nov_F1', 'Nov_F2', 'Dec_F1'
        ];
        
        const phaseNPS = {};
        const phaseData = {};
        
        // Initialize ALL phases with 0 and collect data
        allPhases.forEach(phase => {
            phaseNPS[phase] = 0;
            
            // Get ALL data for this phase
            const allPhaseData = this.filteredData.filter(d => d.triggerPhase === phase);
            // Get responses received
            const responseData = allPhaseData.filter(d => d.responseReceived === true);
            
            console.log(`Phase ${phase}:`, {
                totalRecords: allPhaseData.length,
                responsesReceived: responseData.length,
                sampleData: allPhaseData.slice(0, 2)
            });
            
            phaseData[phase] = {
                responses: responseData.length,
                promoters: responseData.reduce((sum, d) => sum + (d.promoter === true ? 1 : 0), 0),
                passives: responseData.reduce((sum, d) => sum + (d.passive === true ? 1 : 0), 0),
                detractors: responseData.reduce((sum, d) => sum + (d.detractor === true ? 1 : 0), 0)
            };
            
            if (responseData.length > 0) {
                const promoterSum = phaseData[phase].promoters;
                const detractorSum = phaseData[phase].detractors;
                const responseSum = responseData.length;
                
                phaseNPS[phase] = Math.round(((promoterSum / responseSum) - (detractorSum / responseSum)) * 100);
                
                if (phase === 'July-F1' || phase === 'July-F2') {
                    console.log(`*** ${phase} DETAILED CALCULATION ***`);
                    console.log('Response data:', responseData);
                    console.log('Promoters:', promoterSum, 'Detractors:', detractorSum, 'Total:', responseSum);
                    console.log('Calculated NPS:', phaseNPS[phase]);
                }
            }
        });
        
        console.log('=== NPS TREND DEBUG ===');
        console.log('All phases to display:', allPhases);
        console.log('NPS values:', phaseNPS);
        console.log('Phase data details:', phaseData);
        
        // Force all phases to appear with minimum height
        const xValues = allPhases;
        const yValues = allPhases.map(phase => {
            const score = phaseNPS[phase] || 0;
            return score === 0 ? 1 : score; // Minimum height of 1 for visibility
        });
        
        // NPS Bars trace
        const npsTrace = {
            x: xValues,
            y: yValues,
            type: 'bar',
            width: 0.8, // Make bars wider for better visibility
            marker: { 
                color: allPhases.map(phase => {
                    const score = phaseNPS[phase] || 0;
                    if (score === 0) return '#ff9999'; // Bright red for missing Jul_F1/Jul_F2 to make them obvious
                    if (score >= 70) return '#28a745';
                    if (score >= 50) return '#20c997';
                    if (score > 0) return '#ffc107';
                    if (score >= -50) return '#fd7e14';
                    return '#dc3545';
                }),
                line: { width: 2, color: '#000000' },
                opacity: 1 // Full opacity for all bars
            },
            hovertemplate: '<b>Trigger Phase: %{x}</b><br>' +
                          'NPS Score: %{customdata.actualNPS}<br>' +
                          '<i>%{customdata.status}</i><br>' +
                          '<extra></extra>',
            customdata: allPhases.map(phase => {
                const data = phaseData[phase];
                const totalResponses = data.responses;
                const promoters = data.promoters;
                const detractors = data.detractors;
                const actualNPS = phaseNPS[phase] || 0;
                
                let status;
                if (totalResponses === 0) {
                    status = 'No survey responses received';
                } else {
                    status = `${totalResponses} responses | ${promoters} promoters | ${detractors} detractors`;
                }
                
                return { 
                    status: status,
                    actualNPS: actualNPS,
                    phase: phase
                };
            }),
            text: allPhases.map(phase => {
                const actualScore = phaseNPS[phase] || 0;
                return actualScore === 0 ? '0' : actualScore.toString();
            }),
            textposition: 'outside',
            textfont: { size: 9, color: '#333' }
        };
        

        
        const layout = {
            xaxis: { 
                title: { text: 'Trigger Phase', font: { size: 12, family: 'Segoe UI' } },
                tickangle: -45,
                tickfont: { size: 9, family: 'Segoe UI' },
                gridcolor: 'rgba(128,128,128,0.2)',
                showgrid: true,
                automargin: true
            },
            yaxis: { 
                title: { text: 'NPS Score', font: { size: 10, family: 'Segoe UI' } },
                range: [-100, 100],
                tickfont: { size: 8, family: 'Segoe UI' },
                gridcolor: 'rgba(128,128,128,0.2)',
                showgrid: true,
                zeroline: true,
                zerolinecolor: 'rgba(255,0,0,0.7)',
                zerolinewidth: 2
            },
            height: 350,
            margin: { t: 20, b: 100, l: 50, r: 30 },
            font: { family: 'Segoe UI', size: 11 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            hovermode: 'x unified'
        };
        
        Plotly.newPlot('npsTrendChart', [npsTrace], layout, {responsive: true});
    }

    populatePDLScorecard() {
        const pdlData = {};
        
        // Group data by PDL and calculate metrics
        this.filteredData.forEach(record => {
            const pdl = record.pdl2025 || 'Unknown';
            
            if (!pdlData[pdl]) {
                pdlData[pdl] = {
                    surveysInitiated: 0,
                    responsesReceived: 0,
                    detractors: 0,
                    passives: 0,
                    promoters: 0
                };
            }
            
            if (record.surveyInitiated === true) {
                pdlData[pdl].surveysInitiated++;
            }
            if (record.responseReceived === true) {
                pdlData[pdl].responsesReceived++;
                
                if (record.detractor === true) {
                    pdlData[pdl].detractors++;
                } else if (record.passive === true) {
                    pdlData[pdl].passives++;
                } else if (record.promoter === true) {
                    pdlData[pdl].promoters++;
                }
            }
        });
        
        // Calculate totals for overall performance
        let totalSurveysInitiated = 0;
        let totalResponsesReceived = 0;
        let totalDetractors = 0;
        let totalPassives = 0;
        let totalPromoters = 0;
        
        Object.values(pdlData).forEach(data => {
            totalSurveysInitiated += data.surveysInitiated;
            totalResponsesReceived += data.responsesReceived;
            totalDetractors += data.detractors;
            totalPassives += data.passives;
            totalPromoters += data.promoters;
        });
        
        // Sort PDLs by name
        const sortedPDLs = Object.keys(pdlData).sort();
        
        const tbody = document.getElementById('pdlScorecardBody');
        tbody.innerHTML = '';
        
        // Add PDL rows
        sortedPDLs.forEach(pdl => {
            const data = pdlData[pdl];
            const responseRate = data.surveysInitiated > 0 ? Math.round((data.responsesReceived / data.surveysInitiated) * 100) : 0;
            const nps = data.responsesReceived > 0 ? Math.round(((data.promoters / data.responsesReceived) - (data.detractors / data.responsesReceived)) * 100) : 0;
            
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="fw-bold">${pdl}</td>
                <td class="text-center">${data.surveysInitiated}</td>
                <td class="text-center">${data.responsesReceived}</td>
                <td class="text-center ${this.getPDLCellClass('detractor', data.detractors)}">${data.detractors}</td>
                <td class="text-center ${this.getPDLCellClass('passive', data.passives)}">${data.passives}</td>
                <td class="text-center ${this.getPDLCellClass('promoter', data.promoters)}">${data.promoters}</td>
                <td class="text-center ${this.getNPSCellClass(nps)}">${nps}</td>
                <td class="text-center">${responseRate}%</td>
            `;
            tbody.appendChild(row);
        });
        
        // Add overall performance row
        const overallResponseRate = totalSurveysInitiated > 0 ? Math.round((totalResponsesReceived / totalSurveysInitiated) * 100) : 0;
        const overallNPS = totalResponsesReceived > 0 ? Math.round(((totalPromoters / totalResponsesReceived) - (totalDetractors / totalResponsesReceived)) * 100) : 0;
        
        const overallRow = document.createElement('tr');
        overallRow.className = 'table-info fw-bold';
        overallRow.innerHTML = `
            <td class="fw-bold">Overall Yr-25 Performance</td>
            <td class="text-center">${totalSurveysInitiated}</td>
            <td class="text-center">${totalResponsesReceived}</td>
            <td class="text-center ${this.getPDLCellClass('detractor', totalDetractors)}">${totalDetractors}</td>
            <td class="text-center ${this.getPDLCellClass('passive', totalPassives)}">${totalPassives}</td>
            <td class="text-center ${this.getPDLCellClass('promoter', totalPromoters)}">${totalPromoters}</td>
            <td class="text-center ${this.getNPSCellClass(overallNPS)}">${overallNPS}</td>
            <td class="text-center">${overallResponseRate}%</td>
        `;
        tbody.appendChild(overallRow);
        
        // Update PDL count
        document.getElementById('pdlCount').textContent = `${sortedPDLs.length} PDLs`;
    }
    
    getPDLCellClass(type, value) {
        if (value === 0) return '';
        switch (type) {
            case 'detractor': return 'bg-danger text-white';
            case 'passive': return 'bg-warning text-dark';
            case 'promoter': return 'bg-success text-white';
            default: return '';
        }
    }
    
    getNPSCellClass(nps) {
        if (nps >= 70) return 'bg-success text-white';
        if (nps >= 50) return 'bg-warning text-dark';
        if (nps >= 0) return 'bg-info text-white';
        return 'bg-danger text-white';
    }

    generateAccountNPSChart() {
        const accountNPS = {};
        
        // Calculate NPS by account
        const accounts = [...new Set(this.filteredData.map(d => d.parentAccount))];
        
        accounts.forEach(account => {
            const accountData = this.filteredData.filter(d => d.parentAccount === account && d.responseReceived === true);
            if (accountData.length > 0) {
                const promoters = accountData.filter(d => d.promoter === true).length;
                const detractors = accountData.filter(d => d.detractor === true).length;
                const total = accountData.length;
                
                accountNPS[account] = {
                    score: Math.round(((promoters / total) - (detractors / total)) * 100),
                    total: total,
                    promoters: promoters,
                    detractors: detractors
                };
            }
        });
        
        // Get top 10 accounts by response count
        const topAccounts = Object.entries(accountNPS)
            .sort((a, b) => b[1].total - a[1].total)
            .slice(0, 10);
        
        const trace = {
            x: topAccounts.map(([account, data]) => {
                const shortName = account.length > 15 ? account.substring(0, 15) + '...' : account;
                return shortName;
            }),
            y: topAccounts.map(([account, data]) => data.score),
            type: 'bar',
            marker: {
                color: topAccounts.map(([account, data]) => {
                    if (data.score >= 70) return '#28a745';
                    if (data.score >= 50) return '#20c997';
                    if (data.score >= 0) return '#ffc107';
                    if (data.score >= -50) return '#fd7e14';
                    return '#dc3545';
                }),
                line: { width: 1, color: 'rgba(0,0,0,0.1)' }
            },
            hovertemplate: '<b>%{customdata.fullName}</b><br>' +
                          'NPS Score: %{y}<br>' +
                          'Total Responses: %{customdata.total}<br>' +
                          'Promoters: %{customdata.promoters}<br>' +
                          'Detractors: %{customdata.detractors}<extra></extra>',
            customdata: topAccounts.map(([account, data]) => ({
                fullName: account,
                total: data.total,
                promoters: data.promoters,
                detractors: data.detractors
            }))
        };
        
        const layout = {
            xaxis: { 
                title: { text: 'Account Name', font: { size: 10, family: 'Segoe UI' } },
                tickangle: -45,
                tickfont: { size: 7, family: 'Segoe UI' },
                automargin: true
            },
            yaxis: { 
                title: { text: 'NPS Score', font: { size: 10, family: 'Segoe UI' } },
                range: [-100, 100],
                tickfont: { size: 8, family: 'Segoe UI' },
                gridcolor: 'rgba(128,128,128,0.2)',
                showgrid: true,
                zeroline: true,
                zerolinecolor: 'rgba(255,0,0,0.7)',
                zerolinewidth: 2
            },
            height: 180,
            margin: { t: 2, b: 30, l: 20, r: 2 },
            font: { family: 'Segoe UI', size: 7 },
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            annotations: [
                {
                    x: 0.5,
                    y: -0.3,
                    xref: 'paper',
                    yref: 'paper',
                    text: 'Top 10 Accounts by Response Volume',
                    showarrow: false,
                    font: { size: 7, color: '#666', family: 'Segoe UI' }
                }
            ]
        };
        
        Plotly.newPlot('accountNPSChart', [trace], layout, {responsive: true});
    }

    populateDataTable() {
        const tbody = document.getElementById('dataTableBody');
        const maxRows = Math.min(500, this.filteredData.length);
        
        tbody.innerHTML = this.filteredData.slice(0, maxRows).map(record => {
            const classification = this.getClassification(record);
            const npsDisplay = record.npsScore !== null ? record.npsScore : 'N/A';
            
            return `
                <tr>
                    <td><span class="phase-badge">${record.triggerPhase}</span></td>
                    <td class="cycle-column"><span class="cycle-badge">${record.cycle}</span></td>
                    <td title="${record.parentAccount}">${record.parentAccount.length > 30 ? record.parentAccount.substring(0, 30) + '...' : record.parentAccount}</td>
                    <td title="${record.esaProject}">${record.esaProject.length > 25 ? record.esaProject.substring(0, 25) + '...' : record.esaProject}</td>
                    <td>${record.pdl2025}</td>
                    <td><span class="badge ${record.surveyInitiated ? 'bg-success' : 'bg-secondary'}">${record.surveyInitiated ? 'Yes' : 'No'}</span></td>
                    <td><span class="badge ${this.getResponseBadgeClass(record.responseReceived)}">${this.getResponseText(record.responseReceived)}</span></td>
                    <td><span class="badge ${this.getClassificationBadgeClass(classification)}">${classification}</span></td>
                    <td><strong class="${this.getNPSClass(record.npsScore)}">${npsDisplay}</strong></td>
                </tr>
            `;
        }).join('');
        
        // Update filtered count
        document.getElementById('filteredCount').textContent = `${this.filteredData.length} records`;
        
        if (maxRows < this.filteredData.length) {
            tbody.innerHTML += `<tr><td colspan="9" class="text-center text-muted"><strong>Showing ${maxRows} of ${this.filteredData.length} records</strong><br><small>Use filters to narrow down results</small></td></tr>`;
        }
    }

    getClassification(record) {
        if (record.responseReceived !== true) return 'No Response';
        if (record.promoter === true) return 'Promoter';
        if (record.passive === true) return 'Passive';
        if (record.detractor === true) return 'Detractor';
        return 'Unclassified';
    }

    getResponseBadgeClass(responseReceived) {
        if (responseReceived === true) return 'bg-success';
        if (responseReceived === false) return 'bg-danger';
        return 'bg-warning';
    }

    getResponseText(responseReceived) {
        if (responseReceived === true) return 'Received';
        if (responseReceived === false) return 'Not Received';
        return 'Pending';
    }

    getClassificationBadgeClass(classification) {
        switch (classification) {
            case 'Promoter': return 'bg-success';
            case 'Passive': return 'bg-warning';
            case 'Detractor': return 'bg-danger';
            case 'No Response': return 'bg-secondary';
            default: return 'bg-light text-dark';
        }
    }

    // Filter methods
    populateFilters() {
        console.log('Populating filters with raw data count:', this.rawData.length);
        
        // Populate phase filter
        const phaseFilter = document.getElementById('phaseFilter');
        const phases = [...new Set(this.rawData.map(d => d.triggerPhase))]
            .filter(phase => phase && phase.trim() !== '') // Remove empty phases
            .sort();
        
        console.log('Unique phases found:', phases);
        
        phaseFilter.innerHTML = '<option value="">All Phases</option>';
        phases.forEach(phase => {
            phaseFilter.innerHTML += `<option value="${phase}">${phase}</option>`;
        });
        
        // Populate account filter
        const accountFilter = document.getElementById('accountFilter');
        const accounts = [...new Set(this.rawData.map(d => d.parentAccount))]
            .filter(account => account && account.trim() !== '') // Remove empty accounts
            .sort();
        
        console.log('Unique accounts found:', accounts.length, 'accounts');
        console.log('First 5 accounts:', accounts.slice(0, 5));
        
        accountFilter.innerHTML = '<option value="">All Accounts</option>';
        accounts.forEach(account => {
            const displayName = account.length > 50 ? account.substring(0, 50) + '...' : account;
            accountFilter.innerHTML += `<option value="${account}">${displayName}</option>`;
        });
        
        console.log('Filters populated - Phases:', phases.length, 'Accounts:', accounts.length);
    }

    applyFilters() {
        const cycleFilter = document.getElementById('cycleFilter').value;
        const phaseFilter = document.getElementById('phaseFilter').value;
        const accountFilter = document.getElementById('accountFilter').value;
        
        this.currentFilters = {
            cycle: cycleFilter,
            phase: phaseFilter,
            account: accountFilter
        };
        
        this.filteredData = this.rawData.filter(record => {
            if (cycleFilter && record.cycle !== cycleFilter) return false;
            if (phaseFilter && record.triggerPhase !== phaseFilter) return false;
            if (accountFilter && record.parentAccount !== accountFilter) return false;
            return true;
        });
        
        // Regenerate dashboard with filtered data
        this.generateDashboard();
    }

    // Utility methods
    showProgress(percent, message) {
        const progressContainer = document.getElementById('progressContainer');
        const progressBar = document.getElementById('progressBar');
        const progressText = document.getElementById('progressText');
        
        progressContainer.style.display = 'block';
        progressBar.style.width = percent + '%';
        progressText.textContent = message;
    }

    hideProgress() {
        document.getElementById('progressContainer').style.display = 'none';
    }

    exportResults() {
        if (this.filteredData.length === 0) {
            alert('No data to export');
            return;
        }
        
        // Prepare export data
        const exportData = this.filteredData.map(record => ({
            'Trigger Phase': record.triggerPhase,
            'Cycle': record.cycle,
            'Parent Account Name': record.parentAccount,
            'ESA Project Name': record.esaProject,
            '2025_PDL': record.pdl2025,
            'Survey Initiated': record.surveyInitiated ? 'Yes' : 'No',
            'Response Received': this.getResponseText(record.responseReceived),
            'Classification': this.getClassification(record),
            'NPS Score': record.npsScore !== null ? record.npsScore : 'N/A',
            'Is Promoter': record.promoter === true ? 'Yes' : 'No',
            'Is Passive': record.passive === true ? 'Yes' : 'No',
            'Is Detractor': record.detractor === true ? 'Yes' : 'No'
        }));
        
        // Create and download CSV
        const csv = this.convertToCSV(exportData);
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `CSAT_Analysis_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
    }

    convertToCSV(data) {
        if (data.length === 0) return '';
        
        const headers = Object.keys(data[0]);
        const csvContent = [
            headers.join(','),
            ...data.map(row => 
                headers.map(header => {
                    const value = row[header];
                    return typeof value === 'string' && value.includes(',') ? `"${value}"` : value;
                }).join(',')
            )
        ].join('\n');
        
        return csvContent;
    }
}

// Global instance
const csatDashboard = new CSATDashboard();

// Event handlers
function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    document.querySelector('.upload-area').classList.remove('dragover');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        processFile(files[0]);
    }
}

function handleDragOver(e) {
    e.preventDefault();
    document.querySelector('.upload-area').classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    document.querySelector('.upload-area').classList.remove('dragover');
}

function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
        processFile(file);
    }
}

async function processFile(file) {
    if (!file.name.toLowerCase().match(/\.(xlsx|xls)$/)) {
        alert('Please select an Excel file (.xlsx or .xls)');
        return;
    }
    
    await csatDashboard.processExcelFile(file);
}

function applyFilters() {
    csatDashboard.applyFilters();
}

function exportResults() {
    csatDashboard.exportResults();
}

function toggleTableView() {
    const table = document.querySelector('.data-table');
    if (table.style.maxHeight === 'none') {
        table.style.maxHeight = '400px';
    } else {
        table.style.maxHeight = 'none';
    }
}

// Initialize drag and drop handlers
document.addEventListener('DOMContentLoaded', function() {
    const uploadArea = document.querySelector('.upload-area');
    if (uploadArea) {
        uploadArea.addEventListener('dragover', handleDragOver);
        uploadArea.addEventListener('dragleave', handleDragLeave);
        uploadArea.addEventListener('drop', handleDrop);
    }
});
