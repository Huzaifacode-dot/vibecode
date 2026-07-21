import os
import re

base_dir = r'c:\Users\vishu\CAMPUS CONNECT\vibecode\frontend\js'
main_js_path = os.path.join(base_dir, 'main.js')

with open(main_js_path, 'w', encoding='utf-8') as main_f:
    main_f.write("// --- MAIN ENTRY POINT ---\n\n")
    
    # Process core/ and views/
    for folder in ['core', 'views']:
        folder_path = os.path.join(base_dir, folder)
        for file in os.listdir(folder_path):
            if file.endswith('.js'):
                rel_path = f"./{folder}/{file}"
                
                with open(os.path.join(folder_path, file), 'r', encoding='utf-8') as f:
                    content = f.read()
                    
                # Find all exported functions
                exports = []
                for m in re.finditer(r'^export\s+(?:async\s+)?function\s+([a-zA-Z0-9_]+)\s*\(', content, flags=re.MULTILINE):
                    exports.append(m.group(1))
                    
                if exports:
                    exports_str = ", ".join(exports)
                    main_f.write(f"import {{ {exports_str} }} from '{rel_path}';\n")
                    for export in exports:
                        main_f.write(f"window.{export} = {export};\n")
                        
    # Additional window bindings for state variables
    main_f.write("\n// Expose state mutators for legacy support if needed\n")
    main_f.write("import { state, setCurrentUser, setSelectedChatUser } from './core/state.js';\n")
    main_f.write("window.state = state;\n")
    main_f.write("window.setCurrentUser = setCurrentUser;\n")
    main_f.write("window.setSelectedChatUser = setSelectedChatUser;\n")
    
    # Global init
    main_f.write("\n// Initialize App\n")
    main_f.write("document.addEventListener('DOMContentLoaded', () => {\n")
    main_f.write("    if (localStorage.getItem('theme') === 'dark') {\n")
    main_f.write("        document.body.classList.remove('light-mode');\n")
    main_f.write("        document.body.classList.add('dark-mode');\n")
    main_f.write("        const icon = document.querySelector('#theme-toggle i');\n")
    main_f.write("        if (icon) icon.className = 'fas fa-sun';\n")
    main_f.write("    }\n")
    main_f.write("    window.initApp();\n")
    main_f.write("});\n")

print("main.js created.")
