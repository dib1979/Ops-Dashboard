import tkinter as tk
from tkinter import ttk, messagebox, scrolledtext
import webbrowser
import subprocess
import os
import sys
from typing import List, Dict, Optional
import urllib.parse

class WindowsTroubleshooterGUI:
    def __init__(self, root):
        self.root = root
        self.setup_gui()
        self.setup_utilities()
        
    def setup_gui(self):
        """Initialize the main window and UI components"""
        self.root.title("Windows Troubleshooter")
        self.root.geometry("900x700")
        
        # Configure style
        self.style = ttk.Style()
        self.style.configure('TButton', padding=5)
        self.style.configure('TFrame', background='#f0f0f0')
        
        # Create notebook for tabs
        self.notebook = ttk.Notebook(self.root)
        self.notebook.pack(fill=tk.BOTH, expand=True)
        
        # Create frames for each tab
        self.troubleshooter_frame = ttk.Frame(self.notebook)
        self.utilities_frame = ttk.Frame(self.notebook)
        self.search_frame = ttk.Frame(self.notebook)
        
        self.notebook.add(self.troubleshooter_frame, text="Troubleshooter")
        self.notebook.add(self.utilities_frame, text="System Utilities")
        self.notebook.add(self.search_frame, text="Web Search")
        
        # Initialize all tabs
        self.setup_troubleshooter_tab()
        self.setup_utilities_tab()
        self.setup_search_tab()
    
    def setup_troubleshooter_tab(self):
        """Set up the main troubleshooter tab"""
        # Create a canvas with scrollbar
        canvas = tk.Canvas(self.troubleshooter_frame)
        scrollbar = ttk.Scrollbar(self.troubleshooter_frame, orient="vertical", command=canvas.yview)
        self.scrollable_frame = ttk.Frame(canvas)
        
        self.scrollable_frame.bind(
            "<Configure>",
            lambda e: canvas.configure(scrollregion=canvas.bbox("all"))
        )
        
        canvas.create_window((0, 0), window=self.scrollable_frame, anchor="nw")
        canvas.configure(yscrollcommand=scrollbar.set)
        
        # Add content to the scrollable frame
        self.setup_main_menu(self.scrollable_frame)
        
        # Pack the canvas and scrollbar
        canvas.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")
    
    def setup_main_menu(self, parent_frame):
        """Set up the main menu in the troubleshooter tab"""
        # Clear existing widgets
        for widget in parent_frame.winfo_children():
            widget.destroy()
            
        # Title
        title = ttk.Label(
            parent_frame,
            text="Windows Troubleshooter",
            font=('Helvetica', 16, 'bold')
        )
        title.pack(pady=20)
        
        # Menu buttons
        menu_items = [
            ("Network Problems", self.show_network_menu),
            ("Performance Issues", self.show_performance_menu),
            ("Startup Problems", self.show_startup_menu),
            ("Application Crashes", self.show_application_menu),
            ("Update Issues", self.show_update_menu)
        ]
        
        for text, command in menu_items:
            btn = ttk.Button(
                parent_frame,
                text=text,
                command=command,
                width=30
            )
            btn.pack(pady=5)
    
    def setup_utilities_tab(self):
        """Set up the system utilities tab"""
        # Clear existing widgets
        for widget in self.utilities_frame.winfo_children():
            widget.destroy()
            
        # Create a canvas with scrollbar
        canvas = tk.Canvas(self.utilities_frame)
        scrollbar = ttk.Scrollbar(self.utilities_frame, orient="vertical", command=canvas.yview)
        scrollable_frame = ttk.Frame(canvas)
        
        scrollable_frame.bind(
            "<Configure>",
            lambda e: canvas.configure(scrollregion=canvas.bbox("all"))
        )
        
        canvas.create_window((0, 0), window=scrollable_frame, anchor="nw")
        canvas.configure(yscrollcommand=scrollbar.set)
        
        # Add utility buttons
        utilities = [
            ("System Information", "msinfo32"),
            ("Device Manager", "devmgmt.msc"),
            ("Disk Management", "diskmgmt.msc"),
            ("Event Viewer", "eventvwr.msc"),
            ("Services", "services.msc"),
            ("Task Manager", "taskmgr"),
            ("Windows Update", "ms-settings:windowsupdate"),
            ("Network Connections", "ncpa.cpl"),
            ("Programs and Features", "appwiz.cpl"),
            ("System Properties", "sysdm.cpl"),
            ("Command Prompt", "cmd"),
            ("PowerShell", "powershell"),
            ("Registry Editor", "regedit"),
            ("System Configuration", "msconfig"),
            ("Disk Cleanup", "cleanmgr"),
            ("Resource Monitor", "resmon"),
            ("Performance Monitor", "perfmon"),
            ("Windows Defender", "windowsdefender:"),
            ("Control Panel", "control"),
            ("Task Scheduler", "taskschd.msc")
        ]
        
        # Add buttons in a grid
        row, col = 0, 0
        max_cols = 3
        
        for name, command in utilities:
            btn = ttk.Button(
                scrollable_frame,
                text=name,
                command=lambda c=command: self.run_utility(c),
                width=25
            )
            btn.grid(
                row=row, 
                column=col, 
                padx=5, 
                pady=5, 
                sticky="nsew"
            )
            
            col += 1
            if col >= max_cols:
                col = 0
                row += 1
        
        # Configure grid weights
        for i in range(max_cols):
            scrollable_frame.columnconfigure(i, weight=1)
            
        # Pack the canvas and scrollbar
        canvas.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")
    
    def setup_search_tab(self):
        """Set up the web search tab"""
        # Search box
        search_frame = ttk.Frame(self.search_frame)
        search_frame.pack(fill=tk.X, pady=10, padx=10)
        
        self.search_var = tk.StringVar()
        self.search_entry = ttk.Entry(
            search_frame, 
            textvariable=self.search_var,
            width=50
        )
        self.search_entry.pack(side=tk.LEFT, padx=5)
        self.search_entry.bind('<Return>', lambda e: self.search_web())
        
        search_btn = ttk.Button(
            search_frame,
            text="Search Web",
            command=self.search_web
        )
        search_btn.pack(side=tk.LEFT, padx=5)
        
        # Search results
        self.search_results = scrolledtext.ScrolledText(
            self.search_frame,
            wrap=tk.WORD,
            width=100,
            height=25
        )
        self.search_results.pack(fill=tk.BOTH, expand=True, padx=10, pady=5)
        self.search_results.config(state=tk.DISABLED)
        
        # Common searches
        common_frame = ttk.LabelFrame(self.search_frame, text="Common Issues", padding=10)
        common_frame.pack(fill=tk.X, padx=10, pady=5)
        
        common_issues = [
            "Blue Screen of Death", 
            "Windows Update Error",
            "Printer Not Working",
            "No Internet Connection"
        ]
        
        for issue in common_issues:
            btn = ttk.Button(
                common_frame,
                text=issue,
                command=lambda x=issue: self.set_search_text(x),
                width=20
            )
            btn.pack(side=tk.LEFT, padx=5)
    
    def set_search_text(self, text: str):
        """Set search text and perform search"""
        self.search_var.set(text)
        self.notebook.select(2)  # Switch to search tab
        self.search_entry.focus()
        self.search_web()
    
    def setup_utilities(self):
        """Initialize system utilities"""
        self.utilities = {
            "System Information": "msinfo32",
            "Device Manager": "devmgmt.msc",
            "Disk Management": "diskmgmt.msc",
            "Event Viewer": "eventvwr.msc",
            "Services": "services.msc",
            "Task Manager": "taskmgr",
            "Windows Update": "ms-settings:windowsupdate",
            "Network Connections": "ncpa.cpl",
            "Programs and Features": "appwiz.cpl",
            "System Properties": "sysdm.cpl",
            "Command Prompt": "cmd",
            "PowerShell": "powershell",
            "Registry Editor": "regedit",
            "System Configuration": "msconfig",
            "Disk Cleanup": "cleanmgr",
            "Resource Monitor": "resmon",
            "Performance Monitor": "perfmon",
            "Windows Defender": "windowsdefender:",
            "Control Panel": "control",
            "Task Scheduler": "taskschd.msc"
        }
    
    def run_utility(self, command: str):
        """Run a system utility"""
        try:
            if command.startswith("ms-settings:") or command.startswith("windowsdefender:"):
                os.system(f"start {command}")
            else:
                os.system(command)
        except Exception as e:
            messagebox.showerror("Error", f"Failed to start utility: {str(e)}")
    
    def search_web(self):
        """Search the web for solutions"""
        query = self.search_var.get().strip()
        if not query:
            messagebox.showwarning("Warning", "Please enter a search term")
            return
            
        try:
            # Encode the query for URL
            query_encoded = urllib.parse.quote_plus(f"windows {query} site:microsoft.com")
            search_url = f"https://www.bing.com/search?q={query_encoded}"
            
            # Update UI
            self.search_results.config(state=tk.NORMAL)
            self.search_results.delete(1.0, tk.END)
            self.search_results.insert(tk.END, f"Search results for: {query}\n\n")
            self.search_results.insert(tk.END, f"Opening in browser: {search_url}")
            self.search_results.config(state=tk.DISABLED)
            
            # Open in default browser
            webbrowser.open(search_url)
            
        except Exception as e:
            messagebox.showerror("Error", f"Search failed: {str(e)}")
    
    # Menu navigation methods
    def show_network_menu(self):
        self.show_category_menu(
            "Network Problems",
            [
                ("Can't connect to Wi-Fi", self.show_wifi_solution),
                ("Slow internet speed", self.show_slow_internet_solution),
                ("Limited connectivity", self.show_limited_connectivity_solution),
                ("DNS issues", self.show_dns_solution),
                ("Network adapter problems", self.show_network_adapter_solution)
            ]
        )

    def show_performance_menu(self):
        self.show_category_menu(
            "Performance Issues",
            [
                ("Computer is slow", self.show_slow_computer_solution),
                ("High disk usage", self.show_disk_usage_solution),
                ("High CPU usage", self.show_cpu_usage_solution),
                ("Low memory", self.show_low_memory_solution),
                ("Run Performance Troubleshooter", self.run_performance_troubleshooter)
            ]
        )

    def show_startup_menu(self):
        self.show_category_menu(
            "Startup Problems",
            [
                ("Computer won't start", self.show_wont_start_solution),
                ("Slow startup", self.show_slow_startup_solution),
                ("Automatic repair loop", self.show_automatic_repair_solution),
                ("Blue/Black screen at startup", self.show_startup_bsod_solution),
                ("Manage Startup Programs", self.manage_startup_programs)
            ]
        )

    def show_application_menu(self):
        self.show_category_menu(
            "Application Crashes",
            [
                ("Application won't start", self.show_app_wont_start_solution),
                ("Application crashes on launch", self.show_app_crash_solution),
                ("Application runs slowly", self.show_app_slow_solution),
                ("Application not responding", self.show_app_not_responding_solution),
                ("Repair or Reset App", self.repair_reset_app)
            ]
        )

    def show_update_menu(self):
        self.show_category_menu(
            "Update Issues",
            [
                ("Windows Update won't install", self.show_update_wont_install_solution),
                ("Update stuck downloading", self.show_update_stuck_solution),
                ("Error codes when updating", self.show_update_error_solution),
                ("Check for updates manually", self.check_for_updates),
                ("Reset Windows Update components", self.reset_windows_update)
            ]
        )

    def show_category_menu(self, title: str, items: list):
        """Show a category menu with the given title and items"""
        # Clear existing widgets
        for widget in self.scrollable_frame.winfo_children():
            widget.destroy()
        
        # Back button
        back_btn = ttk.Button(
            self.scrollable_frame,
            text="← Back to Main Menu",
            command=lambda: self.setup_main_menu(self.scrollable_frame)
        )
        back_btn.pack(anchor='nw', pady=(0, 10))
        
        # Title
        title_label = ttk.Label(
            self.scrollable_frame,
            text=title,
            font=('Helvetica', 14, 'bold')
        )
        title_label.pack(pady=(0, 20))
        
        # Menu items
        for text, command in items:
            btn = ttk.Button(
                self.scrollable_frame,
                text=text,
                command=command,
                width=40
            )
            btn.pack(pady=5, fill=tk.X)

    # Solution display methods
    def show_solution(self, title: str, solution: str, is_automated: bool = False):
        """Display a solution in a new window"""
        solution_win = tk.Toplevel(self.root)
        solution_win.title(f"Solution: {title}")
        solution_win.geometry("700x500")
        
        # Title
        ttk.Label(
            solution_win,
            text=title,
            font=('Helvetica', 14, 'bold')
        ).pack(pady=10)
        
        # Solution text
        solution_text = scrolledtext.ScrolledText(
            solution_win,
            wrap=tk.WORD,
            width=80,
            height=20,
            font=('Consolas', 10)
        )
        solution_text.pack(padx=10, pady=10, fill=tk.BOTH, expand=True)
        solution_text.insert(tk.INSERT, solution)
        solution_text.config(state=tk.DISABLED)
        
        # Buttons frame
        btn_frame = ttk.Frame(solution_win)
        btn_frame.pack(pady=10)
        
        if is_automated:
            run_btn = ttk.Button(
                btn_frame,
                text="Run Automated Fix",
                command=lambda: self.run_automated_fix(title),
                width=20
            )
            run_btn.pack(side=tk.LEFT, padx=5)
        
        close_btn = ttk.Button(
            btn_frame,
            text="Close",
            command=solution_win.destroy,
            width=20
        )
        close_btn.pack(side=tk.LEFT, padx=5)

    # Network solutions
    def show_wifi_solution(self):
        solution = """1. Check if Wi-Fi is turned on
   - Look for the Wi-Fi icon in the system tray
   - Click to see available networks

2. Restart your router
   - Unplug your router from power
   - Wait 30 seconds
   - Plug it back in and wait for all lights to stabilize

3. Run Network Troubleshooter
   - Right-click the network icon in the system tray
   - Select "Troubleshoot problems"
   - Follow the on-screen instructions

4. Update network drivers
   - Press Windows + X and select "Device Manager"
   - Expand "Network adapters"
   - Right-click your network adapter and select "Update driver"
   - Choose "Search automatically for updated driver software\""""
        self.show_solution("Wi-Fi Connection Issues", solution, False)

    def show_slow_internet_solution(self):
        solution = """1. Run a speed test
   - Visit speedtest.net
   - Click "Go" to test your connection speed
   - Compare with your ISP's advertised speeds

2. Close bandwidth-heavy applications
   - Check for downloads, updates, or streaming services
   - Close any unnecessary browser tabs

3. Check for network congestion
   - Disconnect other devices from the network
   - Test speed again

4. Contact your ISP
   - If issues persist, contact your Internet Service Provider
   - Provide them with your speed test results"""
        self.show_solution("Slow Internet Speed", solution, False)

    def show_limited_connectivity_solution(self):
        solution = """1. Restart your computer and router
   - Power cycle your router (unplug for 30 seconds)
   - Restart your computer

2. Run Network Troubleshooter
   - Right-click the network icon in the system tray
   - Select "Troubleshoot problems"
   - Follow the on-screen instructions

3. Reset TCP/IP stack
   - Open Command Prompt as Administrator
   - Type: netsh int ip reset
   - Press Enter and restart your computer

4. Update network drivers
   - Press Windows + X and select "Device Manager"
   - Expand "Network adapters"
   - Right-click your network adapter and select "Update driver\""""
        self.show_solution("Limited Connectivity", solution, True)

    def show_network_adapter_solution(self):
        solution = """1. Update network adapter driver
   - Press Windows + X and select "Device Manager"
   - Expand "Network adapters"
   - Right-click your adapter and select "Update driver"
   - Choose "Search automatically for updated driver software"

2. Uninstall and reinstall the adapter
   - In Device Manager, right-click your adapter
   - Select "Uninstall device"
   - Restart your computer (Windows will reinstall the driver)

3. Check for physical issues
   - If using Ethernet, try a different cable
   - Try a different USB port if using a USB adapter
   - Test with a different device to isolate the issue"""
        self.show_solution("Network Adapter Issues", solution, False)

    def show_dns_solution(self):
        solution = """1. Change DNS servers
   - Open Network Connections (ncpa.cpl)
   - Right-click your connection → Properties
   - Select "Internet Protocol Version 4 (TCP/IPv4)" → Properties
   - Choose "Use the following DNS server addresses":
     - Preferred: 8.8.8.8 (Google)
     - Alternate: 1.1.1.1 (Cloudflare)

2. Flush DNS cache
   - Open Command Prompt as Administrator
   - Type: ipconfig /flushdns
   - Press Enter

3. Clear DNS resolver cache
   - In Command Prompt (Admin), type: ipconfig /registerdns
   - Then type: netsh winsock reset
   - Restart your computer"""
        self.show_solution("DNS Issues", solution, True)

    # Performance solutions
    def show_slow_computer_solution(self):
        solution = """1. Check Task Manager
   - Press Ctrl+Shift+Esc
   - Sort by CPU, Memory, and Disk usage
   - Identify and close resource-heavy applications

2. Disable startup programs
   - Open Task Manager → Startup tab
   - Disable unnecessary startup programs
   - Restart your computer

3. Run Disk Cleanup
   - Type "Disk Cleanup" in the Start menu
   - Select your system drive (usually C:)
   - Check all boxes and click OK

4. Check for malware
   - Run Windows Defender or your preferred antivirus
   - Perform a full system scan"""
        self.show_solution("Slow Computer", solution, True)

    def show_disk_usage_solution(self):
        solution = """1. Check disk usage in Task Manager
   - Press Ctrl+Shift+Esc
   - Go to the "Performance" tab
   - Select "Disk" to view usage

2. Disable Windows Search Indexing
   - Open Services (services.msc)
   - Find "Windows Search"
   - Right-click → Properties → Set Startup type to "Disabled"

3. Run Disk Cleanup
   - Type "Disk Cleanup" in Start
   - Select "Clean up system files"
   - Check all boxes and clean up

4. Check for malware
   - Run Windows Defender or your preferred antivirus
   - Perform a full system scan"""
        self.show_solution("High Disk Usage", solution, True)

    def show_cpu_usage_solution(self):
        solution = """1. Identify high CPU processes
   - Open Task Manager (Ctrl+Shift+Esc)
   - Click on the "CPU" column to sort
   - Note any processes using high CPU

2. Update Windows and drivers
   - Open Windows Update
   - Check for and install updates
   - Update device drivers, especially chipset and graphics

3. Check for malware
   - Run a full system scan with Windows Defender
   - Consider using a second-opinion scanner

4. Adjust power settings
   - Open Power Options in Control Panel
   - Select "High performance" or "Balanced" plan
   - Click "Change plan settings" → "Change advanced power settings"
   - Ensure "Processor power management" is set to 100%"""
        self.show_solution("High CPU Usage", solution, False)

    def show_low_memory_solution(self):
        solution = """1. Close unnecessary programs
   - Check system tray for running applications
   - Close browser tabs and applications you're not using

2. Check memory usage
   - Open Task Manager (Ctrl+Shift+Esc)
   - Go to the "Performance" tab
   - Select "Memory" to view usage

3. Adjust virtual memory
   - Press Windows + Pause/Break
   - Click "Advanced system settings"
   - Under Performance, click "Settings"
   - Go to "Advanced" tab → "Change" under Virtual memory
   - Check "Automatically manage paging file size"

4. Add more RAM
   - If you frequently run out of memory
   - Check your system's maximum supported RAM
   - Consider upgrading if possible"""
        self.show_solution("Low Memory", solution, False)

    # Startup solutions
    def show_wont_start_solution(self):
        solution = """1. Try Safe Mode
   - Restart your computer
   - Press F8 repeatedly before Windows starts
   - Select "Safe Mode" and press Enter

2. Use System Restore
   - Boot from Windows installation media
   - Select "Repair your computer"
   - Choose "Troubleshoot" → "Advanced options" → "System Restore"
   - Select a restore point from before the issue started

3. Check for hardware issues
   - Ensure all cables are properly connected
   - Listen for unusual sounds from hard drive
   - Try removing recently added hardware

4. Repair Windows
   - Boot from Windows installation media
   - Select "Repair your computer"
   - Choose "Troubleshoot" → "Startup Repair\""""
        self.show_solution("Computer Won't Start", solution, False)

    def show_slow_startup_solution(self):
        solution = """1. Disable startup programs
   - Open Task Manager (Ctrl+Shift+Esc)
   - Go to the "Startup" tab
   - Disable unnecessary programs
   - Restart your computer

2. Check for disk errors
   - Open Command Prompt as Administrator
   - Type: chkdsk C: /f /r
   - Press Y to schedule for next restart
   - Restart your computer

3. Optimize startup services
   - Press Win+R, type "msconfig", press Enter
   - Go to the "Services" tab
   - Check "Hide all Microsoft services"
   - Disable non-essential services
   - Click "Apply" and restart

4. Consider upgrading hardware
   - Upgrade to an SSD if using HDD
   - Add more RAM if system is low on memory"""
        self.show_solution("Slow Startup", solution, True)

    def show_automatic_repair_solution(self):
        solution = """1. Boot into Advanced Startup
   - Restart your computer
   - As soon as Windows starts, hold down the power button to interrupt
   - Do this 2-3 times until you see "Preparing Automatic Repair"

2. Access Advanced Options
   - Click "Advanced options"
   - Select "Troubleshoot" → "Advanced options"

3. Try these options in order:
   a. Startup Repair
   b. System Restore (if available)
   c. Command Prompt:
      - Type: bootrec /fixmbr
      - Then: bootrec /fixboot
      - Then: bootrec /scanos
      - Then: bootrec /rebuildbcd

4. If still not working, you may need to:
   - Reset your PC (keep files)
   - Perform a clean Windows installation"""
        self.show_solution("Automatic Repair Loop", solution, True)

    def show_startup_bsod_solution(self):
        solution = """1. Boot into Safe Mode
   - Restart your computer
   - Press F8 repeatedly before Windows starts
   - Select "Safe Mode with Networking"

2. Check for recent changes
   - Uninstall recently installed software
   - Roll back recent driver updates
   - Remove newly added hardware

3. Run System File Checker
   - Open Command Prompt as Administrator
   - Type: sfc /scannow
   - Wait for the scan to complete

4. Check for memory issues
   - Type "Windows Memory Diagnostic" in Start
   - Select "Restart now and check for problems"
   - Your computer will restart and check for memory issues"""
        self.show_solution("Startup BSOD", solution, True)

    # Application solutions
    def show_app_wont_start_solution(self):
        solution = """1. Run as Administrator
   - Right-click the application shortcut
   - Select "Run as administrator"

2. Check for compatibility issues
   - Right-click the application shortcut
   - Select "Properties"
   - Go to the "Compatibility" tab
   - Try running in compatibility mode for an earlier Windows version

3. Reinstall the application
   - Open Settings → Apps → Apps & features
   - Find the application and select "Uninstall"
   - Download the latest version from the official website
   - Reinstall the application

4. Check for missing dependencies
   - Install the latest Visual C++ Redistributable
   - Install .NET Framework if required
   - Update DirectX"""
        self.show_solution("Application Won't Start", solution, False)

    def show_app_crash_solution(self):
        solution = """1. Check for application updates
   - Open the application's menu
   - Look for "Check for Updates" or similar
   - Install any available updates

2. Update your graphics drivers
   - Right-click Start → Device Manager
   - Expand "Display adapters"
   - Right-click your graphics card → "Update driver"
   - Select "Search automatically for updated driver software"

3. Check Event Viewer for errors
   - Press Win+X → Event Viewer
   - Look under "Windows Logs" → "Application"
   - Check for error messages related to the application

4. Disable add-ons or extensions
   - Some applications support running in safe mode
   - Try disabling any add-ons or extensions"""
        self.show_solution("Application Crashes", solution, False)

    def show_app_slow_solution(self):
        solution = """1. Check system requirements
   - Ensure your computer meets the minimum requirements
   - Close other resource-intensive applications

2. Adjust application settings
   - Lower graphics quality settings
   - Reduce resolution
   - Disable unnecessary features

3. Clear application cache
   - Check the application's settings for cache or temporary files
   - Clear the cache if possible

4. Check for memory leaks
   - Open Task Manager (Ctrl+Shift+Esc)
   - Look for unusually high memory usage
   - Restart the application if memory usage is high"""
        self.show_solution("Application Runs Slowly", solution, False)

    def show_app_not_responding_solution(self):
        solution = """1. Wait and be patient
   - The application might be processing
   - Give it a few minutes to respond

2. End the task and restart
   - Press Ctrl+Shift+Esc to open Task Manager
   - Find the application under "Apps"
   - Select it and click "End task"
   - Restart the application

3. Check for conflicting software
   - Temporarily disable antivirus/firewall
   - Close other running applications
   - Check for known conflicts online

4. Repair or reinstall
   - Open Settings → Apps → Apps & features
   - Find the application
   - Select "Modify" or "Repair" if available
   - If not, uninstall and reinstall the application"""
        self.show_solution("Application Not Responding", solution, False)

    # Update solutions
    def show_update_wont_install_solution(self):
        solution = """1. Run Windows Update Troubleshooter
   - Open Settings → Update & Security → Troubleshoot
   - Select "Windows Update" → "Run the troubleshooter"
   - Apply any fixes and try updating again

2. Free up disk space
   - You need at least 20GB of free space
   - Use Disk Cleanup to remove temporary files
   - Uninstall unused applications

3. Reset Windows Update components
   - This requires administrative privileges
   - We can run the reset tool for you
   - Click "Run Automated Fix" below

4. Manually download updates
   - Visit Microsoft Update Catalog
   - Download and install updates manually"""
        self.show_solution("Windows Update Won't Install", solution, True)

    def show_update_stuck_solution(self):
        solution = """1. Restart Windows Update service
   - Press Win+R, type "services.msc", press Enter
   - Find "Windows Update" in the list
   - Right-click → "Restart"
   - Also restart "Background Intelligent Transfer Service"

2. Clear Windows Update cache
   - Open Command Prompt as Administrator
   - Type these commands one by one:
     net stop wuauserv
     net stop bits
     net stop cryptsvc
     ren C:\\Windows\\SoftwareDistribution SoftwareDistribution.old
     ren C:\\Windows\\System32\\catroot2 catroot2.old
     net start wuauserv
     net start bits
     net start cryptsvc

3. Run Windows Update again
   - After performing these steps
   - Try checking for updates again"""
        self.show_solution("Update Stuck Downloading", solution, True)

    def show_update_error_solution(self):
        solution = """Common Windows Update error codes and solutions:

1. Error 0x80070020
   - Close any open programs
   - Restart your computer
   - Try updating again

2. Error 0x80073712
   - Run System File Checker:
     - Open Command Prompt as Admin
     - Type: sfc /scannow
     - Restart your computer

3. Error 0x8024402C
   - Check your internet connection
   - Try using a different network
   - Temporarily disable VPN or proxy

4. Error 0x80070003
   - Run Disk Cleanup
   - Delete temporary files
   - Check disk for errors"""
        self.show_solution("Windows Update Error Codes", solution, False)

    # Automated fix methods
    def run_automated_fix(self, fix_type: str):
        """Run an automated fix based on the type"""
        try:
            if fix_type == "Limited Connectivity":
                self.run_network_reset()
            elif fix_type == "DNS Issues":
                self.reset_dns_cache()
            elif fix_type == "High Disk Usage":
                self.run_disk_cleanup()
            elif fix_type == "Slow Startup":
                self.optimize_startup()
            elif fix_type == "Windows Update Won't Install":
                self.reset_windows_update()
            else:
                messagebox.showinfo("Info", f"Automated fix for {fix_type} is not implemented yet.")
        except Exception as e:
            messagebox.showerror("Error", f"Failed to run automated fix: {str(e)}")

    def run_network_reset(self):
        """Reset network components"""
        try:
            commands = [
                'ipconfig /release',
                'ipconfig /flushdns',
                'ipconfig /renew',
                'netsh winsock reset',
                'netsh int ip reset'
            ]
            
            result = ""
            for cmd in commands:
                process = subprocess.Popen(
                    cmd,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    shell=True,
                    text=True
                )
                stdout, stderr = process.communicate()
                result += f"Command: {cmd}\n"
                result += f"Output: {stdout}\n"
                if stderr:
                    result += f"Error: {stderr}\n"
                result += "-" * 50 + "\n"
            
            self.show_solution(
                "Network Reset Results",
                "Network reset completed. Please restart your computer.\n\n" + result,
                False
            )
        except Exception as e:
            messagebox.showerror("Error", f"Failed to reset network: {str(e)}")

    def reset_dns_cache(self):
        """Reset DNS resolver cache"""
        try:
            commands = [
                'ipconfig /flushdns',
                'ipconfig /registerdns',
                'netsh winsock reset'
            ]
            
            result = ""
            for cmd in commands:
                process = subprocess.Popen(
                    cmd,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    shell=True,
                    text=True
                )
                stdout, stderr = process.communicate()
                result += f"Command: {cmd}\n"
                result += f"Output: {stdout}\n"
                if stderr:
                    result += f"Error: {stderr}\n"
                result += "-" * 50 + "\n"
            
            self.show_solution(
                "DNS Cache Reset",
                "DNS cache has been reset. You may need to restart your computer.\n\n" + result,
                False
            )
        except Exception as e:
            messagebox.showerror("Error", f"Failed to reset DNS cache: {str(e)}")

    def run_disk_cleanup(self):
        """Run disk cleanup utility"""
        try:
            subprocess.Popen('cleanmgr /sagerun:1', shell=True)
            messagebox.showinfo(
                "Disk Cleanup",
                "Disk Cleanup has been started. Please follow the on-screen instructions."
            )
        except Exception as e:
            messagebox.showerror("Error", f"Failed to start Disk Cleanup: {str(e)}")

    def optimize_startup(self):
        """Optimize startup programs"""
        try:
            subprocess.Popen('taskmgr', shell=True)
            messagebox.showinfo(
                "Startup Optimization",
                "Task Manager has been opened. Go to the 'Startup' tab to manage startup programs.\n\n"
                "Disable any unnecessary programs to improve startup time."
            )
        except Exception as e:
            messagebox.showerror("Error", f"Failed to open Task Manager: {str(e)}")

    def reset_windows_update(self):
        """Reset Windows Update components"""
        try:
            # Create a batch file to reset Windows Update components
            batch_script = """@echo off
echo Stopping Windows Update services...
net stop wuauserv
net stop cryptSvc
net stop bits
net stop msiserver

echo Renaming SoftwareDistribution and Catroot2 folders...
ren C:\\Windows\\SoftwareDistribution SoftwareDistribution.old
ren C:\\Windows\\System32\\catroot2 catroot2.old

echo Re-registering Windows Update DLLs...
regsvr32.exe /s atl.dll
regsvr32.exe /s urlmon.dll
regsvr32.exe /s mshtml.dll
regsvr32.exe /s shdocvw.dll
regsvr32.exe /s browseui.dll
regsvr32.exe /s jscript.dll
regsvr32.exe /s vbscript.dll
regsvr32.exe /s scrrun.dll
regsvr32.exe /s msxml.dll
regsvr32.exe /s msxml3.dll
regsvr32.exe /s msxml6.dll
regsvr32.exe /s actxprxy.dll
regsvr32.exe /s shdocvw.dll

echo Resetting Windows Update components...
DISM.exe /Online /Cleanup-image /Restorehealth
sfc /scannow

echo Starting Windows Update services...
net start wuauserv
net start cryptSvc
net start bits
net start msiserver

echo Windows Update components have been reset.
pause
"""
            # Write the batch file
            with open("reset_windows_update.bat", "w") as f:
                f.write(batch_script)
            
            # Run the batch file as administrator
            import ctypes
            ctypes.windll.shell32.ShellExecuteW(
                None, "runas", "cmd.exe", "/c reset_windows_update.bat", None, 1
            )
            
        except Exception as e:
            messagebox.showerror("Error", f"Failed to reset Windows Update: {str(e)}")

    # Utility methods
    def run_performance_troubleshooter(self):
        """Run the Windows Performance Troubleshooter"""
        try:
            subprocess.Popen('msdt.exe /id PerformanceDiagnostic', shell=True)
            messagebox.showinfo(
                "Performance Troubleshooter",
                "The Performance Troubleshooter has been launched. "
                "Please follow the on-screen instructions."
            )
        except Exception as e:
            messagebox.showerror("Error", f"Failed to start Performance Troubleshooter: {str(e)}")

    def manage_startup_programs(self):
        """Open the Startup Apps settings page"""
        try:
            subprocess.Popen('start ms-settings:startupapps', shell=True)
        except Exception as e:
            messagebox.showerror("Error", f"Could not open Startup Apps: {str(e)}")

    def repair_reset_app(self):
        """Open the Apps & Features settings page"""
        try:
            subprocess.Popen('start ms-settings:appsfeatures', shell=True)
        except Exception as e:
            messagebox.showerror("Error", f"Could not open Apps & Features: {str(e)}")

    def check_for_updates(self):
        """Open Windows Update settings"""
        try:
            subprocess.Popen('start ms-settings:windowsupdate', shell=True)
        except Exception as e:
            messagebox.showerror("Error", f"Could not open Windows Update: {str(e)}")

def main():
    try:
        root = tk.Tk()
        app = WindowsTroubleshooterGUI(root)
        root.mainloop()
    except Exception as e:
        messagebox.showerror("Fatal Error", f"Application failed to start: {str(e)}")
        sys.exit(1)

if __name__ == "__main__":
    main()