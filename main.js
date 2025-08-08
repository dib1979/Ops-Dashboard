const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs-extra');
const XLSX = require('xlsx');
const moment = require('moment');
const nodemailer = require('nodemailer');
const pptxgen = require('pptxgenjs');

// Keep a global reference of the window object
let mainWindow;

// Configuration
const config = {
    inputFolder: './input',
    outputFolder: './reports',
    processedFolder: './processed',
    configFile: './app-config.json'
};

class Ops360App {
    constructor() {
        this.settings = this.loadSettings();
        this.setupDirectories();
    }

    loadSettings() {
        try {
            if (fs.existsSync(config.configFile)) {
                return JSON.parse(fs.readFileSync(config.configFile, 'utf8'));
            }
        } catch (error) {
            console.error('Error loading settings:', error);
        }
        
        return {
            emailSettings: {
                email: '',
                password: '',
                recipients: []
            },
            lastUsedFile: '',
            autoSend: true,
            slaTarget: 240
        };
    }

    saveSettings() {
        try {
            fs.writeFileSync(config.configFile, JSON.stringify(this.settings, null, 2));
        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }

    setupDirectories() {
        fs.ensureDirSync(config.inputFolder);
        fs.ensureDirSync(config.outputFolder);
        fs.ensureDirSync(config.processedFolder);
    }

    async processExcelFile(filePath) {
        try {
            const workbook = XLSX.readFile(filePath);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const rawData = XLSX.utils.sheet_to_json(worksheet);

            const processedData = {
                monthly: {},
                towers: {},
                categories: {},
                resolvers: {},
                sla: [],
                metadata: {
                    totalRecords: rawData.length,
                    processedAt: moment().toISOString(),
                    fileName: path.basename(filePath)
                }
            };

            rawData.forEach(row => {
                if (!row.month || !row.tower_name) return;

                const month = row.month;
                const tower = row.tower_name;
                const category = row.Category || 'Unknown';
                const resolver = row.resolved_by_name || 'Unknown';

                // Monthly aggregation
                if (!processedData.monthly[month]) {
                    processedData.monthly[month] = { user: 0, osmosys: 0 };
                }
                if (row.bem_user === 'User') {
                    processedData.monthly[month].user++;
                } else {
                    processedData.monthly[month].osmosys++;
                }

                // Tower aggregation
                if (!processedData.towers[tower]) {
                    processedData.towers[tower] = {
                        total: 0,
                        monthly: {},
                        categories: {},
                        resolvers: {}
                    };
                }
                
                processedData.towers[tower].total++;
                
                if (!processedData.towers[tower].monthly[month]) {
                    processedData.towers[tower].monthly[month] = { user: 0, osmosys: 0 };
                }
                
                if (row.bem_user === 'User') {
                    processedData.towers[tower].monthly[month].user++;
                } else {
                    processedData.towers[tower].monthly[month].osmosys++;
                }

                // Categories
                if (!processedData.towers[tower].categories[category]) {
                    processedData.towers[tower].categories[category] = 0;
                }
                processedData.towers[tower].categories[category]++;

                // Resolvers
                if (!processedData.towers[tower].resolvers[resolver]) {
                    processedData.towers[tower].resolvers[resolver] = 0;
                }
                processedData.towers[tower].resolvers[resolver]++;

                // SLA calculation
                if (row.date_received && row.sn_opened_at) {
                    const dateReceived = moment(row.date_received);
                    const snOpened = moment(row.sn_opened_at);
                    if (dateReceived.isValid() && snOpened.isValid()) {
                        const slaMins = Math.abs(dateReceived.diff(snOpened, 'minutes'));
                        processedData.sla.push({
                            tower: tower,
                            month: month,
                            sla: slaMins,
                            withinTarget: slaMins <= this.settings.slaTarget
                        });
                    }
                }
            });

            return processedData;
        } catch (error) {
            throw new Error(`Failed to process Excel file: ${error.message}`);
        }
    }

    async generatePresentation(processedData, outputPath) {
        const pres = new pptxgen();
        
        // Calculate key metrics
        const totalIncidents = Object.values(processedData.towers).reduce((sum, tower) => sum + tower.total, 0);
        const totalTowers = Object.keys(processedData.towers).length;
        const avgSLA = processedData.sla.length > 0 ? 
            Math.round(processedData.sla.reduce((sum, item) => sum + item.sla, 0) / processedData.sla.length) : 0;
        const slaAchievement = processedData.sla.length > 0 ?
            Math.round((processedData.sla.filter(item => item.withinTarget).length / processedData.sla.length) * 100) : 0;

        // Slide 1: Title Slide
        const slide1 = pres.addSlide();
        slide1.addText('Ops360 Incident Dashboard Report', {
            x: 1, y: 1.5, w: 8, h: 1.5,
            fontSize: 36, bold: true, align: 'center',
            color: '2E74B5'
        });
        slide1.addText('Automated Analytics Report', {
            x: 1, y: 3, w: 8, h: 1,
            fontSize: 24, align: 'center',
            color: '666666'
        });
        slide1.addText(`Generated: ${moment().format('MMMM DD, YYYY HH:mm')}`, {
            x: 1, y: 4.5, w: 8, h: 0.5,
            fontSize: 16, align: 'center',
            color: '999999'
        });

        // Slide 2: Executive Summary
        const slide2 = pres.addSlide();
        slide2.addText('📊 Executive Summary', {
            x: 0.5, y: 0.5, w: 9, h: 1,
            fontSize: 28, bold: true,
            color: '2E74B5'
        });

        const summaryData = [
            [{ text: 'Metric', options: { bold: true, fill: { color: 'E7E6E6' } }}, 
             { text: 'Value', options: { bold: true, fill: { color: 'E7E6E6' } }}],
            ['Total Incidents', { text: totalIncidents.toLocaleString(), options: { bold: true, color: '2E74B5' }}],
            ['Active Service Towers', totalTowers],
            ['Average SLA (minutes)', avgSLA],
            ['SLA Achievement Rate', `${slaAchievement}%`],
            ['SLA Target', `${this.settings.slaTarget} minutes`],
            ['Analysis Period', `${Object.keys(processedData.monthly).length} months`],
            ['Data Source', processedData.metadata.fileName]
        ];

        slide2.addTable(summaryData, {
            x: 1, y: 1.5, w: 8, h: 4.5,
            border: { type: 'solid', color: 'CFCFCF', pt: 1 },
            fill: { color: 'F9F9F9' },
            fontSize: 12
        });

        // Slide 3: Top Performing Towers
        const slide3 = pres.addSlide();
        slide3.addText('🏢 Top Performing Service Towers', {
            x: 0.5, y: 0.5, w: 9, h: 1,
            fontSize: 28, bold: true,
            color: '2E74B5'
        });

        const topTowers = Object.entries(processedData.towers)
            .sort(([,a], [,b]) => b.total - a.total)
            .slice(0, 10);

        const towerData = [
            [{ text: 'Service Tower', options: { bold: true, fill: { color: 'E7E6E6' }}}, 
             { text: 'Total Incidents', options: { bold: true, fill: { color: 'E7E6E6' }}}, 
             { text: 'Monthly Average', options: { bold: true, fill: { color: 'E7E6E6' }}},
             { text: 'Performance', options: { bold: true, fill: { color: 'E7E6E6' }}}]
        ];
        
        topTowers.forEach(([tower, data]) => {
            const monthlyAvg = Math.round(data.total / Object.keys(processedData.monthly).length);
            const performance = monthlyAvg > 100 ? 'High Volume' : monthlyAvg > 50 ? 'Medium Volume' : 'Low Volume';
            towerData.push([
                tower.length > 25 ? tower.substring(0, 25) + '...' : tower,
                data.total.toLocaleString(),
                monthlyAvg.toLocaleString(),
                performance
            ]);
        });

        slide3.addTable(towerData, {
            x: 0.2, y: 1.5, w: 9.6, h: 5,
            border: { type: 'solid', color: 'CFCFCF', pt: 1 },
            fill: { color: 'F9F9F9' },
            fontSize: 10
        });

        // Slide 4: SLA Performance Analysis
        const slide4 = pres.addSlide();
        slide4.addText('⏱️ SLA Performance Analysis', {
            x: 0.5, y: 0.5, w: 9, h: 1,
            fontSize: 28, bold: true,
            color: '2E74B5'
        });

        // Calculate SLA distribution
        const slaRanges = ['0-60', '61-120', '121-240', '241-360', '360+'];
        const distribution = [0, 0, 0, 0, 0];
        
        processedData.sla.forEach(item => {
            if (item.sla <= 60) distribution[0]++;
            else if (item.sla <= 120) distribution[1]++;
            else if (item.sla <= 240) distribution[2]++;
            else if (item.sla <= 360) distribution[3]++;
            else distribution[4]++;
        });

        const slaData = [
            [{ text: 'SLA Range (minutes)', options: { bold: true, fill: { color: 'E7E6E6' }}}, 
             { text: 'Incident Count', options: { bold: true, fill: { color: 'E7E6E6' }}}, 
             { text: 'Percentage', options: { bold: true, fill: { color: 'E7E6E6' }}},
             { text: 'Status', options: { bold: true, fill: { color: 'E7E6E6' }}}]
        ];

        const statusLabels = ['Excellent', 'Good', 'On Target', 'At Risk', 'Poor'];
        slaRanges.forEach((range, index) => {
            const percentage = processedData.sla.length > 0 ? 
                Math.round((distribution[index] / processedData.sla.length) * 100) : 0;
            slaData.push([
                range,
                distribution[index].toLocaleString(),
                `${percentage}%`,
                statusLabels[index]
            ]);
        });

        slide4.addTable(slaData, {
            x: 1, y: 1.5, w: 8, h: 4,
            border: { type: 'solid', color: 'CFCFCF', pt: 1 },
            fill: { color: 'F9F9F9' },
            fontSize: 11
        });

        await pres.writeFile(outputPath);
        return outputPath;
    }

    async sendEmail(presentationPath, processedData) {
        if (!this.settings.emailSettings.email || !this.settings.emailSettings.password) {
            throw new Error('Email credentials not configured');
        }

        const transporter = nodemailer.createTransporter({
            host: 'smtp-mail.outlook.com',
            port: 587,
            secure: false,
            auth: {
                user: this.settings.emailSettings.email,
                pass: this.settings.emailSettings.password
            },
            tls: {
                ciphers: 'SSLv3'
            }
        });

        const totalIncidents = Object.values(processedData.towers).reduce((sum, tower) => sum + tower.total, 0);
        const slaAchievement = processedData.sla.length > 0 ?
            Math.round((processedData.sla.filter(item => item.withinTarget).length / processedData.sla.length) * 100) : 0;

        const mailOptions = {
            from: this.settings.emailSettings.email,
            to: this.settings.emailSettings.recipients.join(', '),
            subject: `🚀 Ops360 Dashboard Report - ${moment().format('MMMM DD, YYYY')}`,
            html: `
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f8f9fa; padding: 20px; border-radius: 10px;">
                    <div style="background: linear-gradient(135deg, #2E74B5, #1e5a96); color: white; padding: 20px; border-radius: 10px; text-align: center; margin-bottom: 20px;">
                        <h1 style="margin: 0; font-size: 24px;">🚀 Ops360 Dashboard Report</h1>
                        <p style="margin: 10px 0 0 0; opacity: 0.9;">Generated: ${moment().format('MMMM DD, YYYY HH:mm')}</p>
                    </div>
                    
                    <div style="background: white; padding: 20px; border-radius: 10px; margin-bottom: 20px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                        <h2 style="color: #2E74B5; margin-top: 0; font-size: 20px;">📊 Key Performance Indicators</h2>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 15px 0;">
                            <div style="background: #e8f4fd; padding: 15px; border-radius: 8px; text-align: center;">
                                <div style="font-size: 24px; font-weight: bold; color: #2E74B5;">${totalIncidents.toLocaleString()}</div>
                                <div style="color: #666; font-size: 14px;">Total Incidents</div>
                            </div>
                            <div style="background: ${slaAchievement >= 90 ? '#e8f5e8' : slaAchievement >= 75 ? '#fff8e1' : '#fde8e8'}; padding: 15px; border-radius: 8px; text-align: center;">
                                <div style="font-size: 24px; font-weight: bold; color: ${slaAchievement >= 90 ? '#2e7d2e' : slaAchievement >= 75 ? '#f57c00' : '#d32f2f'};">${slaAchievement}%</div>
                                <div style="color: #666; font-size: 14px;">SLA Achievement</div>
                            </div>
                        </div>
                        <div style="text-align: center; margin-top: 15px;">
                            <div style="background: #f1f3f4; padding: 10px; border-radius: 5px; display: inline-block;">
                                <strong>Target SLA:</strong> ${this.settings.slaTarget} minutes (${this.settings.slaTarget/60} hours)
                            </div>
                        </div>
                    </div>
                    
                    <div style="background: white; padding: 20px; border-radius: 10px; margin-bottom: 20px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                        <h2 style="color: #2E74B5; margin-top: 0; font-size: 18px;">📋 Report Contents</h2>
                        <ul style="margin: 10px 0; padding-left: 20px;">
                            <li style="margin: 8px 0;">Executive Summary with Key Metrics</li>
                            <li style="margin: 8px 0;">Top ${Object.keys(processedData.towers).length} Service Tower Performance</li>
                            <li style="margin: 8px 0;">Detailed SLA Performance Analysis</li>
                            <li style="margin: 8px 0;">Monthly Trend Insights & Patterns</li>
                        </ul>
                    </div>
                    
                    <div style="background: #2E74B5; color: white; padding: 15px; border-radius: 10px; text-align: center;">
                        <p style="margin: 0; font-size: 14px;">
                            📎 <strong>Presentation attached:</strong> Ops360_Report_${moment().format('YYYYMMDD')}.pptx<br>
                            🤖 <strong>Generated by:</strong> Ops360 One-Click Dashboard v1.0
                        </p>
                    </div>
                </div>
            `,
            attachments: [
                {
                    filename: `Ops360_Report_${moment().format('YYYYMMDD')}.pptx`,
                    path: presentationPath
                }
            ]
        };

        const info = await transporter.sendMail(mailOptions);
        return info;
    }
}

// Initialize the app
const ops360App = new Ops360App();

function createWindow() {
    // Create the browser window
    mainWindow = new BrowserWindow({
        width: 1000,
        height: 700,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        },
        icon: path.join(__dirname, 'assets', 'icon.png'),
        title: 'Ops360 One-Click Dashboard',
        show: false
    });

    // Load the app
    mainWindow.loadFile('app.html');

    // Show window when ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    // Emitted when the window is closed
    mainWindow.on('closed', function () {
        mainWindow = null;
    });

    // Create menu
    const template = [
        {
            label: 'File',
            submenu: [
                {
                    label: 'Select Excel File',
                    accelerator: 'CmdOrCtrl+O',
                    click: selectFile
                },
                {
                    label: 'Settings',
                    accelerator: 'CmdOrCtrl+,',
                    click: () => mainWindow.webContents.send('show-settings')
                },
                { type: 'separator' },
                {
                    label: 'Exit',
                    accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
                    click: () => app.quit()
                }
            ]
        },
        {
            label: 'View',
            submenu: [
                { role: 'reload' },
                { role: 'forceReload' },
                { role: 'toggleDevTools' },
                { type: 'separator' },
                { role: 'resetZoom' },
                { role: 'zoomIn' },
                { role: 'zoomOut' },
                { type: 'separator' },
                { role: 'togglefullscreen' }
            ]
        },
        {
            label: 'Help',
            submenu: [
                {
                    label: 'About',
                    click: () => {
                        dialog.showMessageBox(mainWindow, {
                            type: 'info',
                            title: 'About Ops360 Dashboard',
                            message: 'Ops360 One-Click Dashboard v1.0',
                            detail: 'Automated incident reporting and analytics tool\nBuilt for operational excellence'
                        });
                    }
                },
                {
                    label: 'Open Reports Folder',
                    click: () => shell.openPath(path.resolve(config.outputFolder))
                }
            ]
        }
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}

async function selectFile() {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile'],
        filters: [
            { name: 'Excel Files', extensions: ['xlsx', 'xls'] },
            { name: 'CSV Files', extensions: ['csv'] },
            { name: 'All Files', extensions: ['*'] }
        ]
    });

    if (!result.canceled && result.filePaths.length > 0) {
        mainWindow.webContents.send('file-selected', result.filePaths[0]);
    }
}

// IPC handlers
ipcMain.handle('select-file', selectFile);

ipcMain.handle('process-file', async (event, filePath) => {
    try {
        // Update status
        event.sender.send('status-update', { status: 'processing', message: 'Processing Excel file...' });
        
        const processedData = await ops360App.processExcelFile(filePath);
        
        // Generate presentation
        event.sender.send('status-update', { status: 'generating', message: 'Generating PowerPoint presentation...' });
        
        const timestamp = moment().format('YYYYMMDD_HHmmss');
        const presentationPath = path.join(config.outputFolder, `Ops360_Report_${timestamp}.pptx`);
        
        await ops360App.generatePresentation(processedData, presentationPath);
        
        // Send email if configured and enabled
        if (ops360App.settings.autoSend && ops360App.settings.emailSettings.recipients.length > 0) {
            event.sender.send('status-update', { status: 'sending', message: 'Sending email report...' });
            await ops360App.sendEmail(presentationPath, processedData);
        }
        
        // Move processed file
        const processedPath = path.join(config.processedFolder, `${timestamp}_${path.basename(filePath)}`);
        await fs.move(filePath, processedPath);
        
        event.sender.send('status-update', { 
            status: 'complete', 
            message: 'Report generated successfully!',
            data: {
                presentationPath,
                totalIncidents: Object.values(processedData.towers).reduce((sum, tower) => sum + tower.total, 0),
                totalTowers: Object.keys(processedData.towers).length,
                emailSent: ops360App.settings.autoSend && ops360App.settings.emailSettings.recipients.length > 0
            }
        });
        
        return { success: true };
        
    } catch (error) {
        event.sender.send('status-update', { 
            status: 'error', 
            message: `Error: ${error.message}` 
        });
        return { success: false, error: error.message };
    }
});

ipcMain.handle('get-settings', () => {
    return ops360App.settings;
});

ipcMain.handle('save-settings', (event, settings) => {
    ops360App.settings = { ...ops360App.settings, ...settings };
    ops360App.saveSettings();
    return { success: true };
});

ipcMain.handle('test-email', async (event, emailSettings) => {
    try {
        const transporter = nodemailer.createTransporter({
            host: 'smtp-mail.outlook.com',
            port: 587,
            secure: false,
            auth: {
                user: emailSettings.email,
                pass: emailSettings.password
            }
        });
        
        await transporter.verify();
        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

// App event handlers
app.whenReady().then(createWindow);

app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') app.quit();
});

app.on('activate', function () {
    if (mainWindow === null) createWindow();
});
