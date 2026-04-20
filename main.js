document.addEventListener('DOMContentLoaded', function() {
    const db = firebase.firestore();
    const auth = firebase.auth();

    let currentHospital = null; // Variable to store logged-in hospital info

    // --- Hamburger Menu Logic ---
    const hamburger = document.getElementById('hamburger');
    const navMenu = document.getElementById('nav-menu');

    if (hamburger && navMenu) {
        const toggleMenu = (e) => {
            e.stopPropagation();
            navMenu.classList.toggle('active');
            hamburger.classList.toggle('active');
        };
        hamburger.addEventListener('click', toggleMenu);
        document.addEventListener('click', (e) => {
            if (navMenu.classList.contains('active') && !navMenu.contains(e.target) && !hamburger.contains(e.target)) {
                navMenu.classList.remove('active');
                hamburger.classList.remove('active');
            }
        });
        navMenu.addEventListener('click', (e) => {
            if (e.target.tagName === 'A') {
                navMenu.classList.remove('active');
                hamburger.classList.remove('active');
            }
        });
    }

    // --- Check auth state and customize form for hospitals ---
    auth.onAuthStateChanged(user => {
        if (user) {
            const hospitalRef = db.collection('hospitals').doc(user.uid);
            hospitalRef.get().then(doc => {
                if (doc.exists) {
                    console.log("User is a logged-in hospital.");
                    currentHospital = { id: doc.id, ...doc.data() };
                    customizeFormForHospital();
                }
            });
        }
    });

    function customizeFormForHospital() {
        if (!currentHospital) return;
        const hospitalSelectWrapper = document.getElementById('hospital-select-wrapper');
        const governorateInput = document.getElementById('request-governorate');

        if (hospitalSelectWrapper) {
            hospitalSelectWrapper.style.display = 'none';
        }
        if (governorateInput) {
            governorateInput.value = currentHospital.address;
            governorateInput.readOnly = true;
        }
    }

    // --- Tab Navigation Logic ---
    window.openTab = (event, tabName) => {
        document.querySelectorAll(".tab-content").forEach(tab => tab.classList.remove("active"));
        document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.remove("active"));
        const currentContent = document.getElementById(tabName);
        if (currentContent) currentContent.classList.add("active");
        if(event.currentTarget) event.currentTarget.classList.add('active');

        if (tabName === 'request') {
            if (!currentHospital) {
                 populateHospitalsDropdown();
            } else {
                customizeFormForHospital();
            }
        }
    };
    const defaultTab = document.querySelector('.tab-content.active');
    if (defaultTab && defaultTab.id === 'request' && !currentHospital) {
        populateHospitalsDropdown();
    }

    // --- Function to fetch hospitals and populate the dropdown ---
    function populateHospitalsDropdown() {
        const hospitalSelect = document.getElementById('request-hospital');
        if (!hospitalSelect || hospitalSelect.options.length > 1) return;

        db.collection('hospitals').orderBy('name').get().then(snapshot => {
            snapshot.forEach(doc => {
                const hospital = doc.data();
                const option = document.createElement('option');
                option.value = doc.id;
                option.textContent = hospital.name;
                option.dataset.address = hospital.address;
                hospitalSelect.appendChild(option);
            });
        }).catch(error => {
            console.error("Error fetching hospitals for dropdown: ", error);
        });

        hospitalSelect.addEventListener('change', (e) => {
            const selectedOption = e.target.options[e.target.selectedIndex];
            const address = selectedOption.dataset.address;
            const governorateInput = document.getElementById('request-governorate');
            if (address && governorateInput) {
                governorateInput.value = address;
            }
        });
    }
    
    // --- Blood Request Form Logic ---
    const requestForm = document.getElementById('request-form');
    if(requestForm) {
        requestForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            let hospitalId, hospitalName;

            if (currentHospital) {
                hospitalId = currentHospital.id;
                hospitalName = currentHospital.name;
            } else {
                const hospitalSelect = document.getElementById('request-hospital');
                const selectedHospitalOption = hospitalSelect.options[hospitalSelect.selectedIndex];
                hospitalId = selectedHospitalOption.value;
                hospitalName = selectedHospitalOption.textContent;
            }

            const requestData = {
                hospitalId: hospitalId,
                hospitalName: hospitalName,
                governorate: document.getElementById('request-governorate').value,
                phone: document.getElementById('request-phone').value,
                bloodType: document.getElementById('request-blood-type').value,
                isUrgent: document.getElementById('request-urgent').checked,
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            };

            // DEBUGGING LOG
            console.log('Submitting request FOR hospitalId:', hospitalId);

            const phoneRegex = /^01[0-2,5]{1}[0-9]{8}$/;
            if (!requestData.hospitalId || !requestData.governorate || !requestData.bloodType || !requestData.phone) {
                alert("الرجاء ملء جميع الحقول المطلوبة.");
                return;
            }
            if (!phoneRegex.test(requestData.phone)) {
                 alert("الرجاء إدخال رقم هاتف مصري صحيح.");
                 return;
            }
            db.collection('urgentRequests').add(requestData).then((docRef) => {
                // DEBUGGING LOG
                console.log('Request submitted successfully! Firestore Doc ID:', docRef.id, 'for Hospital ID:', hospitalId);
                alert('تم إرسال طلبك بنجاح! سيظهر في لوحة تحكم المستشفى المختار.');
                requestForm.reset();
                
                if (currentHospital) {
                    document.getElementById('request-governorate').value = currentHospital.address;
                } else {
                    document.getElementById('request-hospital').selectedIndex = 0;
                    document.getElementById('request-governorate').value = '';
                }

            }).catch(error => {
                console.error("Error submitting request: ", error);
                alert('حدث خطأ أثناء إرسال طلبك. الرجاء المحاولة مرة أخرى.');
            });
        });
    }

    // Other functions (getUserLocation, findNearestHospitals, etc.) remain the same...

    // --- Geolocation Logic ---
    window.getUserLocation = () => {
        const locationInput = document.getElementById('request-governorate');
        if (!locationInput.readOnly) { // Only run if field is not readonly
            if (!navigator.geolocation) {
                alert("عذراً، المتصفح لا يدعم تحديد الموقع.");
                return;
            }
            locationInput.value = "جاري تحديد موقعك بدقة...";
            navigator.geolocation.getCurrentPosition(position => {
                const { latitude, longitude } = position.coords;
                fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&accept-language=ar`)
                    .then(res => res.json())
                    .then(data => {
                         const addr = data.address;
                         const locationParts = [ addr.neighbourhood, addr.suburb, addr.city_district, addr.town, addr.village, addr.state || addr.province ];
                         const uniqueParts = locationParts.filter(Boolean).filter((val, i, arr) => arr.indexOf(val) === i);
                         const detailedLocation = uniqueParts.join(', ');
                         locationInput.value = detailedLocation || "فشل تحديد الموقع. الرجاء إدخاله يدوياً.";
                    })
                    .catch(err => {
                        console.error("Error fetching location name: ", err);
                        locationInput.value = "فشل تحديد الموقع. الرجاء إدخاله يدوياً.";
                    });
            }, () => {
                locationInput.value = "";
                alert('فشل الوصول للموقع. الرجاء السماح للمتصفح بذلك أو إدخال المحافظة يدوياً.');
            });
        }
    };

    // --- Find Nearest Hospitals Logic ---
    window.findNearestHospitals = () => {
        const resultsContainer = document.getElementById('hospital-results');
        resultsContainer.innerHTML = '<p>جاري تحديد موقعك...</p>';
        if (!navigator.geolocation) {
            resultsContainer.innerHTML = '<p>عذراً، المتصفح لا يدعم تحديد الموقع.</p>';
            return;
        }
        navigator.geolocation.getCurrentPosition(position => {
            const userLat = position.coords.latitude;
            const userLng = position.coords.longitude;
            resultsContainer.innerHTML = '<p>جاري جلب قائمة المستشفيات...</p>';
            db.collection('hospitals').get().then(querySnapshot => {
                if (querySnapshot.empty) {
                    resultsContainer.innerHTML = '<p>لا توجد مستشفيات مسجلة حالياً.</p>';
                    return;
                }
                const hospitals = querySnapshot.docs.map(doc => {
                    const hospital = doc.data();
                    const distance = getDistance(userLat, userLng, hospital.lat, hospital.lng);
                    return { ...hospital, distance };
                }).sort((a, b) => a.distance - b.distance);
                let html = '<h4>أقرب 5 مستشفيات إليك:</h4>';
                hospitals.slice(0, 5).forEach(hosp => {
                    html += `<div class="card"><h5>${hosp.name}</h5><p>العنوان: ${hosp.address}</p><p>المسافة: ${hosp.distance.toFixed(2)} كم</p></div>`;
                });
                resultsContainer.innerHTML = html;
            });
        }, () => {
            resultsContainer.innerHTML = '<p>لم نتمكن من الوصول لموقعك. الرجاء السماح للمتصفح بذلك.</p>';
        });
    };

    function getDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // Radius of the earth in km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180; 
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
        return R * c;
    }

    // --- Donor Registration Form Logic ---
    const donateForm = document.getElementById('donate-form');
    if(donateForm) {
        donateForm.addEventListener('submit', e => {
            e.preventDefault();
            const formData = {
                name: document.getElementById("donor-name").value,
                bloodType: document.getElementById("donor-blood-type").value,
                age: document.getElementById("donor-age").value,
                phone: document.getElementById("donor-phone").value,
                conditions: document.getElementById("donor-conditions").value,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            };
            if (!formData.name || !formData.bloodType || !formData.age || !formData.phone) {
                alert("الرجاء ملء جميع الحقول الإجبارية.");
                return;
            }
            if (formData.age < 18 || formData.age > 65) {
                alert("عذراً، يجب أن يكون عمر المتبرع بين 18 و 65 عاماً.");
                return;
            }
            const phoneRegex = /^01[0-2,5]{1}[0-9]{8}$/;
            if (!phoneRegex.test(formData.phone)) {
                alert("الرجاء إدخال رقم هاتف مصري صحيح.");
                return;
            }
            db.collection('donors').add(formData).then(() => {
                alert('شكراً لتسجيلك كمتبرع! بياناتك تساهم في إنقاذ حياة.');
                donateForm.reset();
            }).catch(error => {
                console.error("Error adding donor: ", error);
                alert("حدث خطأ أثناء تسجيل بياناتك. الرجاء المحاولة مرة أخرى.");
            });
        });
    }

    // --- Homepage Display Logic ---
    function displayUrgentRequests() {
        const urgentRequestsGrid = document.getElementById('urgent-requests-grid');
        if (!urgentRequestsGrid) return;
        db.collection("urgentRequests").where("isUrgent", "==", true).orderBy("timestamp", "desc").limit(6).get().then((querySnapshot) => {
            if (querySnapshot.empty) {
                urgentRequestsGrid.innerHTML = "<p>لا توجد نداءات عاجلة في الوقت الحالي. شكرًا لاهتمامك.</p>";
                return;
            }
            let cardsHTML = '';
            querySnapshot.forEach((doc) => {
                const request = doc.data();
                cardsHTML += `
                    <div class="urgent-card">
                        <div class="blood-type-badge">${request.bloodType}</div>
                        <h3>${request.hospitalName}</h3>
                        <p><strong>الموقع:</strong> ${request.governorate}</p>
                        <a href="tel:${request.phone}" class="btn btn-secondary">اتصل الآن</a>
                    </div>
                `;
            });
            urgentRequestsGrid.innerHTML = cardsHTML;
        }).catch(error => {
            console.error("Error getting urgent requests: ", error);
            urgentRequestsGrid.innerHTML = '<p>عفواً، حدث خطأ أثناء تحميل النداءات العاجلة.</p>';
        });
    }

    function initCounters() {
        const counters = document.querySelectorAll('.counter');
        if (counters.length === 0) return;
        const speed = 200;
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const counter = entry.target;
                    const updateCount = () => {
                        const target = +counter.getAttribute('data-target');
                        const count = +counter.innerText;
                        const inc = target / speed;
                        if (count < target) {
                            counter.innerText = Math.ceil(count + inc);
                            setTimeout(updateCount, 15);
                        } else {
                            counter.innerText = target;
                        }
                    };
                    updateCount();
                    observer.unobserve(counter);
                }
            });
        }, { threshold: 0.5 });
        counters.forEach(counter => observer.observe(counter));
    }

    // --- Interactive Stats & Map Logic ---
    function calculateMostRequestedBloodType() {
        const bloodTypeElement = document.getElementById('most-requested-blood-type');
        if (!bloodTypeElement) return;

        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

        db.collection('urgentRequests').where('timestamp', '>=', oneWeekAgo).get().then(snapshot => {
            if (snapshot.empty) {
                bloodTypeElement.textContent = '-';
                return;
            }

            const counts = {};
            snapshot.forEach(doc => {
                const type = doc.data().bloodType;
                if(type) {
                    counts[type] = (counts[type] || 0) + 1;
                }
            });

            if (Object.keys(counts).length === 0) {
                 bloodTypeElement.textContent = '-';
                 return;
            }

            const mostRequested = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
            bloodTypeElement.textContent = mostRequested;

        }).catch(error => {
            console.error("Error calculating most requested blood type: ", error);
            bloodTypeElement.textContent = '!';
        });
    }

    function initializeInteractiveMap() {
        const mapElement = document.getElementById('map');
        if (!mapElement || typeof L === 'undefined') return;

        const map = L.map('map').setView([26.8206, 30.8025], 5);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);

        db.collection('hospitals').get().then(snapshot => {
            snapshot.forEach(doc => {
                const hospital = doc.data();
                if (hospital.lat && hospital.lng) {
                    L.marker([hospital.lat, hospital.lng])
                        .addTo(map)
                        .bindPopup(`<b>${hospital.name}</b><br>${hospital.address}`);
                }
            });
        }).catch(error => {
            console.error("Error fetching hospitals for map: ", error);
        });
    }

    // Run all initialization functions on load
    displayUrgentRequests();
    initCounters();
    calculateMostRequestedBloodType();
    initializeInteractiveMap();
});
