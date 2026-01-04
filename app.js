/**
 * EPA Nuclear Medicine License Application
 * Main JavaScript Module
 * Author: Dr.Sameer Akreyi
 */

(function () {
    'use strict';

    // ========================================
    // Constants & Configuration
    // ========================================
    const STORE_KEY = 'epa_nuclear_med_license_entries_v1';
    const EQUIPMENT_ITEMS = [
        'الحواجز الرصاص المتحركة',
        'الصداري الرصاصية',
        'واقيات رقبة',
        'حاويات رصاص'
    ];

    const REQUIRED_FIELDS = [
        'requestType', 'deptName', 'facilityName', 'facilityAddress',
        'facilityEmail', 'mohLetter', 'responsibleName', 'responsiblePhone',

        // مسؤول الوقاية من الإشعاع
        'rsoName', 'rsoPhone', 'rsoEmail', 'rsoDegree', 'rsoSpec',

        // الفيزيائي
        'physName', 'physPhone', 'physEmail', 'physDegree', 'physSpec',

        // الموقع
        'coordX', 'coordY'
    ];

    // ========================================
    // DOM Elements Cache
    // ========================================
    const $ = (id) => document.getElementById(id);
    const elements = {};

    function cacheElements() {
        elements.form = $('epaForm');
        elements.techTable = document.querySelector('#techniciansTable tbody');
        elements.measTable = document.querySelector('#measurementsTable tbody');
        elements.patientsTable = document.querySelector('#patientsTable tbody');
        elements.equipTable = document.querySelector('#equipmentTable tbody');
        elements.previewCard = $('previewCard');
        elements.entriesTable = document.querySelector('#entriesTable tbody');
        elements.toast = $('toast');
        elements.validDot = $('validDot');
        elements.validText = $('validText');
        elements.entriesCount = $('entriesCount');
        elements.lastUpdate = $('lastUpdate');
        elements.mapFrame = $('mapFrame');
    }

    // ========================================
    // Utility Functions
    // ========================================
    const Utils = {
        nowISO: () => new Date().toISOString(),

        prettyDate: (iso) => {
            try {
                return new Date(iso).toLocaleString('ar-IQ');
            } catch {
                return iso;
            }
        },

        safeFileNames: (inputEl) => {
            return Array.from(inputEl?.files || []).map(f => f.name);
        },

        escapeHtml: (str) => {
            return String(str ?? '')
                .replaceAll('&', '&amp;')
                .replaceAll('<', '&lt;')
                .replaceAll('>', '&gt;')
                .replaceAll('"', '&quot;')
                .replaceAll("'", '&#039;');
        },

        generateUUID: () => {
            if (crypto?.randomUUID) {
                return crypto.randomUUID();
            }
            return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
        }
    };

    // ========================================
    // Toast Notifications
    // ========================================
    const Toast = {
        _timeout: null,

        show: (title, message) => {
            $('toastTitle').textContent = title;
            $('toastMsg').textContent = message;
            elements.toast.classList.add('show');

            clearTimeout(Toast._timeout);
            Toast._timeout = setTimeout(() => {
                elements.toast.classList.remove('show');
            }, 3400);
        }
    };

    // ========================================
    // Local Storage Management
    // ========================================
    const Storage = {
        entries: [],

        load: () => {
            try {
                Storage.entries = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
            } catch {
                Storage.entries = [];
            }
            return Storage.entries;
        },

        save: () => {
            localStorage.setItem(STORE_KEY, JSON.stringify(Storage.entries));
        },

        add: (entry) => {
            Storage.entries.push(entry);
            Storage.save();
        },

        clear: () => {
            Storage.entries = [];
            Storage.save();
        }
    };

    // ========================================
    // Dynamic Tables Management
    // ========================================
    const Tables = {
        buildEquipment: () => {
            elements.equipTable.innerHTML = '';
            EQUIPMENT_ITEMS.forEach((name, idx) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
          <td>${name}</td>
          <td>
            <select data-eq-exists="${idx}">
              <option value="">—</option>
              <option>يوجد</option>
              <option>لا يوجد</option>
            </select>
          </td>
          <td><input type="number" min="0" step="1" data-eq-count="${idx}" placeholder="0"></td>
        `;
                elements.equipTable.appendChild(tr);
            });
        },

        addTechnician: (val = {}) => {
            const rowNum = elements.techTable.children.length + 1;
            const tr = document.createElement('tr');
            tr.innerHTML = `
        <td><input type="number" min="1" step="1" value="${val.no ?? rowNum}" data-tech="no"></td>
        <td><input value="${val.name ?? ''}" placeholder="الاسم الكامل" data-tech="name"></td>
        <td><input value="${val.phone ?? ''}" placeholder="07xx..." data-tech="phone"></td>
        <td><input value="${val.email ?? ''}" placeholder="name@example.com" data-tech="email"></td>
        <td>
          <input type="file" multiple data-tech="files">
          <div class="tiny muted" data-tech="filesHint">${(val.files || []).join(', ')}</div>
        </td>
        <td><button type="button" class="btn secondary" style="padding:8px 10px;border-radius:12px" data-tech-remove>حذف</button></td>
      `;
            elements.techTable.appendChild(tr);

            tr.querySelector('[data-tech-remove]').addEventListener('click', () => tr.remove());
        },


        addMeasurement: (val = {}) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
        <td><input value="${val.measurement ?? ''}" placeholder="مثال: 0.5 µSv/h" data-meas="measurement"></td>
        <td><input type="date" value="${val.date ?? ''}" data-meas="date"></td>
        <td><input value="${val.location ?? ''}" placeholder="غرفة.../مخزن..." data-meas="location"></td>
        <td><input value="${val.device ?? ''}" placeholder="اسم الجهاز" data-meas="device"></td>
        <td>
          <select data-meas="within">
            <option value="">—</option>
            <option ${val.within === 'نعم' ? 'selected' : ''}>نعم</option>
            <option ${val.within === 'لا' ? 'selected' : ''}>لا</option>
          </select>
        </td>
        <td>
          <select data-meas="exceed">
            <option value="">—</option>
            <option ${val.exceed === 'نعم' ? 'selected' : ''}>نعم</option>
            <option ${val.exceed === 'لا' ? 'selected' : ''}>لا</option>
          </select>
        </td>
        <td><button type="button" class="btn secondary" style="padding:8px 10px;border-radius:12px" data-meas-remove>حذف</button></td>
      `;
            elements.measTable.appendChild(tr);

            tr.querySelector('[data-meas-remove]').addEventListener('click', () => tr.remove());
        },

        addPatient: (val = {}) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
        <td><input value="${val.name ?? ''}" placeholder="الاسم الكامل" data-p="name"></td>
        <td><input value="${val.file ?? ''}" placeholder="رقم/اسم الملف" data-p="file"></td>
        <td><input value="${val.marks ?? ''}" placeholder="ملاحظات/علامات" data-p="marks"></td>
        <td>
          <input type="file" accept="image/*" data-p="img">
          <div class="tiny muted" data-p="imgHint">${val.img ?? ''}</div>
        </td>
        <td><button type="button" class="btn secondary" style="padding:8px 10px;border-radius:12px" data-p-remove>حذف</button></td>
      `;
            elements.patientsTable.appendChild(tr);

            tr.querySelector('[data-p-remove]').addEventListener('click', () => tr.remove());
        },

        collectTechnicians: () => {
            return Array.from(elements.techTable.querySelectorAll('tr')).map(tr => {
                const get = (k) => tr.querySelector(`[data-tech="${k}"]`);
                const fileInput = get('files');
                const files = Utils.safeFileNames(fileInput);
                const hint = tr.querySelector('[data-tech="filesHint"]');
                if (hint) hint.textContent = files.join(', ');

                const no = Number(get('no')?.value || '');
                return {
                    no: isFinite(no) ? no : null,
                    name: get('name')?.value?.trim() || '',
                    phone: get('phone')?.value?.trim() || '',
                    email: get('email')?.value?.trim() || '',
                    files
                };
            }).filter(r => r.name || r.phone || r.email || r.files.length);
        },


        collectMeasurements: () => {
            return Array.from(elements.measTable.querySelectorAll('tr')).map(tr => {
                const get = (k) => tr.querySelector(`[data-meas="${k}"]`);
                return {
                    measurement: get('measurement')?.value?.trim() || '',
                    date: get('date')?.value || '',
                    location: get('location')?.value?.trim() || '',
                    device: get('device')?.value?.trim() || '',
                    within: get('within')?.value || '',
                    exceed: get('exceed')?.value || ''
                };
            }).filter(r => r.measurement || r.date || r.location || r.device || r.within || r.exceed);
        },

        collectPatients: () => {
            return Array.from(elements.patientsTable.querySelectorAll('tr')).map(tr => {
                const get = (k) => tr.querySelector(`[data-p="${k}"]`);
                const imgInput = get('img');
                const imgName = imgInput?.files?.[0]?.name || '';
                const hint = tr.querySelector('[data-p="imgHint"]');
                if (hint) hint.textContent = imgName;

                return {
                    name: get('name')?.value?.trim() || '',
                    file: get('file')?.value?.trim() || '',
                    marks: get('marks')?.value?.trim() || '',
                    img: imgName
                };
            }).filter(r => r.name || r.file || r.marks || r.img);
        },

        collectEquipment: () => {
            return EQUIPMENT_ITEMS.map((name, idx) => {
                const exists = document.querySelector(`[data-eq-exists="${idx}"]`)?.value || '';
                const count = Number(document.querySelector(`[data-eq-count="${idx}"]`)?.value || '');
                return {
                    name,
                    exists,
                    count: isFinite(count) ? count : null
                };
            });
        }
    };

    // ========================================
    // Map Integration
    // ========================================
    const Map = {
        init: () => {
            window.addEventListener('message', (ev) => {
                if (!ev.data || ev.data.type !== 'EPA_COORD') return;

                const x = Number(ev.data.x);
                const y = Number(ev.data.y);
                $('coordX').value = isFinite(x) ? x.toFixed(6) : '';
                $('coordY').value = isFinite(y) ? y.toFixed(6) : '';
                Form.validate();
            });

            $('btnGeo')?.addEventListener('click', Map.useCurrentLocation);
        },

        useCurrentLocation: async () => {
            if (!navigator.geolocation) {
                Toast.show('تنبيه', 'المتصفح لا يدعم تحديد الموقع.');
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const lat = pos.coords.latitude;
                    const lng = pos.coords.longitude;
                    $('coordX').value = lng.toFixed(6);
                    $('coordY').value = lat.toFixed(6);

                    elements.mapFrame.contentWindow.postMessage({
                        type: 'EPA_FLY',
                        lat,
                        lng,
                        zoom: 16
                    }, '*');

                    Toast.show('تم', 'تم تحديد موقعك وإدراج الإحداثيات.');
                    Form.validate();
                },
                () => Toast.show('تنبيه', 'لم يتم السماح بتحديد الموقع أو حدث خطأ.'),
                { enableHighAccuracy: true, timeout: 8000 }
            );
        }
    };

    // ========================================
    // Form Validation & Management
    // ========================================
    const Form = {
        validate: () => {
            const isValid = REQUIRED_FIELDS.every(id => {
                const el = $(id);
                return el && String(el.value || '').trim().length > 0;
            });

            $('btnSave').disabled = !isValid;
            elements.validText.textContent = isValid ? 'مكتمل' : 'غير مكتمل';
            elements.validDot.className = 'dot ' + (isValid ? 'ok' : 'warn');

            return isValid;
        },

        collectData: () => {
            return {
                id: Utils.generateUUID(),
                created_at: Utils.nowISO(),

                requestType: $('requestType').value,
                deptName: $('deptName').value.trim(),
                facilityName: $('facilityName').value.trim(),
                facilityAddress: $('facilityAddress').value.trim(),
                facilityEmail: $('facilityEmail').value.trim(),
                mohLetter: $('mohLetter').value.trim(),

                responsibleName: $('responsibleName').value.trim(),
                responsiblePhone: $('responsiblePhone').value.trim(),
                responsibleEmail: $('responsibleEmail').value.trim(),
                notesGeneral: $('notesGeneral').value.trim(),

                rso: {
                    name: $('rsoName').value.trim(),
                    phone: $('rsoPhone').value.trim(),
                    email: $('rsoEmail').value.trim(),
                    degree: $('rsoDegree').value.trim(),
                    spec: $('rsoSpec').value.trim(),
                    exp: $('rsoExp').value.trim(),
                    attach: Utils.safeFileNames($('rsoAttach'))
                },

                physicist: {
                    name: $('physName').value.trim(),
                    phone: $('physPhone').value.trim(),
                    email: $('physEmail').value.trim(),
                    degree: $('physDegree').value.trim(),
                    spec: $('physSpec').value.trim(),
                    exp: $('physExp').value.trim(),
                    attach: Utils.safeFileNames($('physAttach'))
                },

                techniciansTable: Tables.collectTechnicians(),

                sources: {
                    isotopeType: $('isotopeType').value.trim(),
                    activity: $('activity').value.trim(),
                    physicalForm: $('physicalForm').value.trim(),
                    manufacturer: $('manufacturer').value.trim(),
                    supplier: $('supplier').value.trim(),
                    sourceContainers: $('sourceContainers').value.trim()
                },

                equipment: Tables.collectEquipment(),
                measurements: Tables.collectMeasurements(),

                programs: {
                    personalMonitoring: $('personalMonitoring').value,
                    qualityProgram: $('qualityProgram').value,
                    qualityReportAttach: Utils.safeFileNames($('qualityReportAttach')),
                    maintenanceProgram: $('maintenanceProgram').value,
                    acceptanceProcedure: $('acceptanceProcedure').value,
                    storageDefined: $('storageDefined').value,
                    safetyProceduresAttach: Utils.safeFileNames($('safetyProceduresAttach')),
                    photosAttach: Utils.safeFileNames($('photosAttach'))
                },

                patientProtection: {
                    supervisionDefined: $('supervisionDefined').value,
                    medicalBySpecialist: $('medicalBySpecialist').value,
                    doctorSupervises: $('doctorSupervises').value,
                    patientInstructions: $('patientInstructions').value,
                    patientDischarge: $('patientDischarge').value,
                    attach: Utils.safeFileNames($('patientAttach'))
                },

                patients: Tables.collectPatients(),

                registers: {
                    regSourceReceipt: $('regSourceReceipt').value,
                    regPersonalMonitoring: $('regPersonalMonitoring').value,
                    regCalibrationSurvey: $('regCalibrationSurvey').value,
                    regQA: $('regQA').value,
                    regMedicalExposure: $('regMedicalExposure').value,
                    regHealthMonitoring: $('regHealthMonitoring').value,
                    regTraining: $('regTraining').value,
                    regMaintenance: $('regMaintenance').value
                },

                geo: {
                    x: $('coordX').value,
                    y: $('coordY').value
                }
            };
        },

        reset: () => {
            elements.form.reset();
            $('coordX').value = '';
            $('coordY').value = '';

            elements.techTable.innerHTML = '';
            elements.measTable.innerHTML = '';
            elements.patientsTable.innerHTML = '';

            Tables.buildEquipment();
            Tables.addTechnician();
            Tables.addMeasurement();
            Tables.addPatient();

            Form.validate();
        },

        submit: (ev) => {
            ev.preventDefault();

            if (!Form.validate()) {
                Toast.show('تنبيه', 'أكمل الحقول المطلوبة أولاً.');
                return;
            }

            const entry = Form.collectData();
            Storage.add(entry);
            Preview.updateCounts();
            Preview.renderTable();

            elements.previewCard.style.display = 'block';
            Form.reset();

            Toast.show('تم', 'تم تسجيل البيانات وتفريغ الحقول لإدخال جديد.');
        }
    };

    // ========================================
    // Preview & Export
    // ========================================
    const Preview = {
        updateCounts: () => {
            const count = Storage.entries.length;
            elements.entriesCount.textContent = count;
            $('btnExport').disabled = count === 0;
            $('btnDownloadJSON').disabled = count === 0;

            if (count > 0) {
                const lastEntry = Storage.entries[count - 1];
                elements.lastUpdate.textContent = Utils.prettyDate(lastEntry.created_at);
            } else {
                elements.lastUpdate.textContent = '—';
            }
        },

        renderTable: () => {
            elements.entriesTable.innerHTML = '';

            Storage.entries.forEach((e, i) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
          <td>${i + 1}</td>
          <td>${Utils.prettyDate(e.created_at)}</td>
          <td><b>${Utils.escapeHtml(e.facilityName)}</b><div class="tiny muted">${Utils.escapeHtml(e.facilityAddress)}</div></td>
          <td><span class="tag">${Utils.escapeHtml(e.requestType || '—')}</span></td>
          <td>${Utils.escapeHtml(e.responsibleName)}<div class="tiny muted">${Utils.escapeHtml(e.responsiblePhone)}</div></td>
          <td>${Utils.escapeHtml(e.geo?.x || '')}</td>
          <td>${Utils.escapeHtml(e.geo?.y || '')}</td>
          <td><button type="button" class="btn secondary" style="padding:8px 10px;border-radius:12px" data-detail="${e.id}">عرض</button></td>
        `;
                elements.entriesTable.appendChild(tr);
            });

            elements.entriesTable.querySelectorAll('[data-detail]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-detail');
                    const entry = Storage.entries.find(x => x.id === id);
                    if (!entry) return;

                    const summary = `اسم المنشأة: ${entry.facilityName}
نوع الطلب: ${entry.requestType}
القسم: ${entry.deptName}
كتاب وزارة الصحة: ${entry.mohLetter}

مسؤول الوقاية من الإشعاع: ${entry.rso?.name} | ${entry.rso?.phone}
الفيزيائي: ${entry.physicist?.name} | ${entry.physicist?.phone}

عدد التقنيين: ${(entry.techniciansTable || []).length}
عدد القياسات: ${(entry.measurements || []).length}
عدد المرضى: ${(entry.patients || []).length}

الموقع: X=${entry.geo?.x}, Y=${entry.geo?.y}`;

                    alert(summary);
                });
            });
        },

        toggle: () => {
            const isHidden = elements.previewCard.style.display === 'none';
            elements.previewCard.style.display = isHidden ? 'block' : 'none';

            if (isHidden) {
                Preview.updateCounts();
                Preview.renderTable();
            }
        }
    };

    // ========================================
    // Export Functions
    // ========================================
    const Export = {
        flattenEntry: (e) => {
            const techList = (e.techniciansTable || [])
                .map(t => `${t.no || ''}:${t.name}|${t.phone}|${t.email}|${(t.files || []).join('~')}`)
                .join(' ; ');

            const measList = (e.measurements || [])
                .map(m => `${m.date || ''}:${m.measurement}|${m.location}|${m.device}|within=${m.within}|exceed=${m.exceed}`)
                .join(' ; ');

            const patientList = (e.patients || [])
                .map(p => `${p.name}|${p.file}|${p.marks}|img=${p.img}`)
                .join(' ; ');

            const equipList = (e.equipment || [])
                .map(eq => `${eq.name}|${eq.exists}|${eq.count ?? ''}`)
                .join(' ; ');

            return {
                id: e.id,
                created_at: e.created_at,
                requestType: e.requestType,
                deptName: e.deptName,
                facilityName: e.facilityName,
                facilityAddress: e.facilityAddress,
                facilityEmail: e.facilityEmail,
                mohLetter: e.mohLetter,
                responsibleName: e.responsibleName,
                responsiblePhone: e.responsiblePhone,
                responsibleEmail: e.responsibleEmail,
                rsoName: e.rso?.name,
                rsoPhone: e.rso?.phone,
                rsoEmail: e.rso?.email,
                rsoDegree: e.rso?.degree,
                rsoSpec: e.rso?.spec,
                rsoAttach: (e.rso?.attach || []).join(' ; '),

                physicistName: e.physicist?.name,
                physicistPhone: e.physicist?.phone,
                physicistEmail: e.physicist?.email,
                physicistDegree: e.physicist?.degree,
                physicistSpec: e.physicist?.spec,
                physicistAttach: (e.physicist?.attach || []).join(' ; '),                isotopeType: e.sources?.isotopeType,
                activity: e.sources?.activity,
                physicalForm: e.sources?.physicalForm,
                manufacturer: e.sources?.manufacturer,
                supplier: e.sources?.supplier,
                sourceContainers: e.sources?.sourceContainers,
                personalMonitoring: e.programs?.personalMonitoring,
                qualityProgram: e.programs?.qualityProgram,
                maintenanceProgram: e.programs?.maintenanceProgram,
                acceptanceProcedure: e.programs?.acceptanceProcedure,
                storageDefined: e.programs?.storageDefined,
                qualityReportAttach: (e.programs?.qualityReportAttach || []).join(' ; '),
                safetyProceduresAttach: (e.programs?.safetyProceduresAttach || []).join(' ; '),
                photosAttach: (e.programs?.photosAttach || []).join(' ; '),
                supervisionDefined: e.patientProtection?.supervisionDefined,
                medicalBySpecialist: e.patientProtection?.medicalBySpecialist,
                doctorSupervises: e.patientProtection?.doctorSupervises,
                patientInstructions: e.patientProtection?.patientInstructions,
                patientDischarge: e.patientProtection?.patientDischarge,
                patientAttach: (e.patientProtection?.attach || []).join(' ; '),
                regSourceReceipt: e.registers?.regSourceReceipt,
                regPersonalMonitoring: e.registers?.regPersonalMonitoring,
                regCalibrationSurvey: e.registers?.regCalibrationSurvey,
                regQA: e.registers?.regQA,
                regMedicalExposure: e.registers?.regMedicalExposure,
                regHealthMonitoring: e.registers?.regHealthMonitoring,
                regTraining: e.registers?.regTraining,
                regMaintenance: e.registers?.regMaintenance,
                coordX: e.geo?.x,
                coordY: e.geo?.y,
                techniciansTable: techList,
                measurementsTable: measList,
                patientsTable: patientList,
                equipmentTable: equipList
            };
        },

        toCSV: (rows) => {
            if (!rows.length) return '';

            const cols = Object.keys(rows[0]);
            const escapeCell = (v) => {
                const s = String(v ?? '');
                const needs = /[",\n]/.test(s);
                const escaped = s.replaceAll('"', '""');
                return needs ? `"${escaped}"` : escaped;
            };

            const head = cols.join(',');
            const body = rows.map(r => cols.map(c => escapeCell(r[c])).join(',')).join('\n');

            return head + '\n' + body;
        },

        downloadBlob: (filename, content, mime) => {
            const blob = new Blob([content], { type: mime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        },

        csv: () => {
            if (!Storage.entries.length) return;

            const flat = Storage.entries.map(Export.flattenEntry);
            const csv = Export.toCSV(flat);
            const filename = `EPA_NuclearMedicine_${new Date().toISOString().slice(0, 10)}.csv`;

            // إضافة BOM لدعم اللغة العربية في Excel وبرامج أخرى
            const csvWithBOM = '\uFEFF' + csv;
            Export.downloadBlob(filename, csvWithBOM, 'text/csv;charset=utf-8');
            Toast.show('تم', 'تم تحميل ملف CSV ويشمل كل عمليات الإدخال.');
        },

        json: () => {
            if (!Storage.entries.length) return;

            const filename = `EPA_NuclearMedicine_${new Date().toISOString().slice(0, 10)}.json`;
            Export.downloadBlob(filename, JSON.stringify(Storage.entries, null, 2), 'application/json;charset=utf-8');

            Toast.show('تم', 'تم تحميل ملف JSON (نسخة كاملة من السجل).');
        }
    };

    // ========================================
    // Event Handlers
    // ========================================
    const Events = {
        init: () => {
            // Form validation on input
            document.addEventListener('input', (e) => {
                if (e.target && (e.target.matches('input') || e.target.matches('select') || e.target.matches('textarea'))) {
                    Form.validate();
                }
            });

            // Form submission
            elements.form.addEventListener('submit', Form.submit);

            // Table row additions
            $('addTechnicianRow')?.addEventListener('click', () => Tables.addTechnician());
            $('addMeasurementRow')?.addEventListener('click', () => Tables.addMeasurement());
            $('addPatientRow')?.addEventListener('click', () => Tables.addPatient());

            // Preview toggle
            $('btnTogglePreview')?.addEventListener('click', Preview.toggle);

            // Clear all
            $('btnClearAll')?.addEventListener('click', () => {
                if (!confirm('سيتم مسح كل السجلات المخزنة محلياً. هل أنت متأكد؟')) return;

                Storage.clear();
                Preview.updateCounts();
                Preview.renderTable();
                Toast.show('تم', 'تم مسح السجل بالكامل.');
            });

            // Reset form
            $('btnResetForm')?.addEventListener('click', Form.reset);

            // Export buttons
            $('btnExport')?.addEventListener('click', Export.csv);
            $('btnDownloadJSON')?.addEventListener('click', Export.json);
        }
    };

    // ========================================
    // Initialization
    // ========================================
    function init() {
        cacheElements();
        Storage.load();

        Tables.buildEquipment();
        Tables.addTechnician();
        Tables.addMeasurement();
        Tables.addPatient();

        Map.init();
        Events.init();

        Preview.updateCounts();
        Form.validate();
    }

    // Start when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
