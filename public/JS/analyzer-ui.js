
/* =====================================================
   CYBERSAFE ANALYZER
   Animated Risk Score Edition
   ===================================================== */


/* ================= DOM ELEMENTS ================= */

const messagePanel = document.getElementById("messagePanel");
const urlPanel = document.getElementById("urlPanel");
const imagePanel = document.getElementById("imagePanel");

const tabs = document.querySelectorAll(".tab");

const messageInput = document.getElementById("messageInput");
const urlInput = document.getElementById("urlInput");

const analyzeButton = document.getElementById("analyzeButton");
const loading = document.getElementById("loading");

const resultSection = document.getElementById("resultSection");

const riskScore = document.getElementById("riskScore");
const riskLevel = document.getElementById("riskLevel");
const riskSummary = document.getElementById("riskSummary");

const riskReasons = document.getElementById("riskReasons");
const recommendations = document.getElementById("recommendations");

const charCount = document.getElementById("charCount");

const imageInput = document.getElementById("imageInput");
const imagePreview = document.getElementById("imagePreview");

const detectedContentBox =
    document.getElementById("detectedContentBox");

const detectedText =
    document.getElementById("detectedText");

const ocrConfidence =
    document.getElementById("ocrConfidence");


/* ================= VARIABLES ================= */

let currentType = "message";
let scoreAnimationFrame = null;


/* =====================================================
   ANIMATED RISK SCORE
   ===================================================== */

function animateRiskScore(targetScore) {

    const circle = document.querySelector(".risk-circle");

    const score = Math.max(
        0,
        Math.min(100, Number(targetScore) || 0)
    );

    // Stop any previous animation
    if (scoreAnimationFrame) {
        cancelAnimationFrame(scoreAnimationFrame);
    }

    const duration = 1600;
    const startTime = performance.now();

    const targetAngle = (score / 100) * 360;

    // Start from zero
    riskScore.textContent = "0";

    if (circle) {
        circle.style.background =
            "conic-gradient(from -90deg, #edf2f8 0deg, #edf2f8 360deg)";
    }

    function animate(currentTime) {

        const elapsed = currentTime - startTime;

        const progress = Math.min(
            elapsed / duration,
            1
        );

        // Smooth ease-out effect
        const easedProgress =
            1 - Math.pow(1 - progress, 3);

        const currentScore = Math.round(
            score * easedProgress
        );

        const currentAngle =
            targetAngle * easedProgress;

        // Animate score number
        riskScore.textContent = currentScore;

        // Animate circular ring
        if (circle) {

            circle.style.background = `
                conic-gradient(
                    from -90deg,
                    #1769ff 0deg,
                    #7057ff ${currentAngle}deg,
                    #edf2f8 ${currentAngle}deg,
                    #edf2f8 360deg
                )
            `;

        }

        if (progress < 1) {

            scoreAnimationFrame =
                requestAnimationFrame(animate);

        } else {

            // Ensure exact final score
            riskScore.textContent = score;

            scoreAnimationFrame = null;

        }

    }

    scoreAnimationFrame =
        requestAnimationFrame(animate);

}


/* =====================================================
   RISK LEVEL ANIMATION
   ===================================================== */

function animateRiskLevel() {

    riskLevel.classList.remove("risk-level-animate");

    // Restart CSS animation
    void riskLevel.offsetWidth;

    riskLevel.classList.add("risk-level-animate");

}


/* =====================================================
   SHARED URL HANDLING
   ===================================================== */

async function handleSharedURL() {

    const params =
        new URLSearchParams(window.location.search);

    const sharedURL =
        params.get("sharedUrl") ||
        params.get("url");

    const pendingURL =
        sharedURL ||
        sessionStorage.getItem("cybersafe_pending_url");

    if (!pendingURL) return;

    sessionStorage.setItem(
        "cybersafe_pending_url",
        pendingURL
    );

    const urlTab =
        document.querySelector('.tab[data-type="url"]');

    if (urlTab) {
        urlTab.click();
    }

    urlInput.value = pendingURL;

    try {

        const client = window.supabaseClient;

        if (!client) {

            alert(
                "Please log in to CyberSafe to analyze this link."
            );

            window.location.href =
                "/login.html?next=" +
                encodeURIComponent("/analyzer.html");

            return;

        }

        const { data, error } =
            await client.auth.getUser();

        if (error || !data.user) {

            window.location.href =
                "/login.html?next=" +
                encodeURIComponent("/analyzer.html");

            return;

        }

        // Start existing URL analysis
        analyzeButton.click();

        sessionStorage.removeItem(
            "cybersafe_pending_url"
        );

    } catch (error) {

        console.error(
            "Shared URL handling failed:",
            error
        );

        alert(
            "Unable to verify your login. Please try again."
        );

    }

}


window.addEventListener(
    "DOMContentLoaded",
    handleSharedURL
);


/* =====================================================
   TABS
   ===================================================== */

tabs.forEach(tab => {

    tab.addEventListener("click", () => {

        tabs.forEach(t =>
            t.classList.remove("active")
        );

        tab.classList.add("active");

        currentType = tab.dataset.type;

        messagePanel.classList.remove("active");
        urlPanel.classList.remove("active");
        imagePanel.classList.remove("active");

        if (currentType === "message") {
            messagePanel.classList.add("active");
        }

        if (currentType === "url") {
            urlPanel.classList.add("active");
        }

        if (currentType === "image") {
            imagePanel.classList.add("active");
        }

    });

});


/* =====================================================
   CHARACTER COUNT
   ===================================================== */

messageInput.addEventListener("input", () => {

    charCount.textContent =
        `${messageInput.value.length} characters`;

});


/* =====================================================
   IMAGE PREVIEW
   ===================================================== */

imageInput.addEventListener("change", () => {

    const file = imageInput.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = function(event) {

        imagePreview.innerHTML = `
            <img
                src="${event.target.result}"
                alt="Uploaded screenshot"
            >
        `;

    };

    reader.readAsDataURL(file);

});


/* =====================================================
   ANALYZE BUTTON
   ===================================================== */

analyzeButton.addEventListener("click", async () => {

    let input = "";

    detectedContentBox.style.display = "none";

    /* ================= MESSAGE ================= */

    if (currentType === "message") {

        input = messageInput.value.trim();

        if (!input) {

            alert("Please enter a message to analyze.");

            return;

        }

    }


    /* ================= URL ================= */

    if (currentType === "url") {

        input = urlInput.value.trim();

        if (!input) {

            alert("Please enter a URL to analyze.");

            return;

        }

    }


    /* =================================================
       SCREENSHOT / GEMINI OCR
       ================================================= */

    if (currentType === "image") {

        const file = imageInput.files[0];

        if (!file) {

            alert("Please upload a screenshot first.");

            return;

        }

        loading.style.display = "block";

        resultSection.style.display = "none";

        document.querySelector(".loading p").textContent =
            "AI is reading the screenshot...";

        try {

            const formData = new FormData();

            formData.append("image", file);

            const response = await fetch(
                "/api/analyze-image",
                {
                    method: "POST",
                    body: formData
                }
            );

            if (!response.ok) {

                throw new Error(
                    "AI image analysis failed."
                );

            }

            const aiResult =
                await response.json();

            const extractedText =
                aiResult.extractedText || "";

            const confidence = Math.round(
                (Number(aiResult.confidence) || 0) * 100
            );


            /* ================= SHOW OCR RESULT ================= */

            detectedText.textContent =
                extractedText ||
                "No readable text detected.";

            detectedContentBox.style.display =
                "block";

            ocrConfidence.textContent =
                `${confidence}%`;


            /* ================= NO TEXT DETECTED ================= */

            if (!extractedText.trim()) {

                loading.style.display = "none";

                displayResult({

                    score: 0,

                    level: "LOW",

                    reasons: [
                        "No readable text was detected in the uploaded image."
                    ],

                    recommendations: [
                        "Upload a clearer screenshot with readable text."
                    ]

                });

                return;

            }


            document.querySelector(".loading p").textContent =
                "Analyzing extracted text...";


            // Preserve existing processing delay
            await new Promise(resolve =>
                setTimeout(resolve, 4500)
            );


            /* ================= EXISTING RISK ENGINE ================= */

            const result =
                analyzeInput(
                    extractedText,
                    "message"
                );


            loading.style.display = "none";

            displayResult(result);

        }

        catch (error) {

            console.error(
                "Screenshot analysis error:",
                error
            );

            loading.style.display = "none";

            alert(
                "Could not analyze the screenshot. Please make sure the server is running and try again."
            );

        }

        return;

    }


    /* =================================================
       MESSAGE URL VALIDATION
       ================================================= */

    if (currentType === "message") {

        const onlyURL =
            /^(https?:\/\/|www\.)[^\s]+$/i.test(input);

        if (onlyURL) {

            resultSection.style.display = "none";

            alert(
                "This looks like a URL. Please use the URL tab to analyze it."
            );

            return;

        }

    }


    /* =================================================
       URL VALIDATION
       ================================================= */

    if (currentType === "url") {

        let validURL = false;

        try {

            const parsedURL = new URL(input);

            validURL =
                (parsedURL.protocol === "http:" ||
                parsedURL.protocol === "https:") &&
                parsedURL.hostname.includes(".");

        }

        catch (error) {

            validURL = false;

        }

        if (!validURL) {

            alert(
                "Please enter a URL or Link, that starts with http:// or https:// and contains a valid domain."
            );

            return;

        }

    }


    /* =================================================
       NORMAL ANALYSIS LOADING
       ================================================= */

    loading.style.display = "block";

    resultSection.style.display = "none";

    const loadingText =
        document.querySelector(".loading p");

    const analysisSteps = [

        "Reading the submitted content...",

        "Checking suspicious patterns...",

        "Analyzing security indicators...",

        "Calculating risk score...",

        "Preparing security recommendations..."

    ];

    let stepIndex = 0;

    loadingText.textContent =
        analysisSteps[stepIndex];

    const stepTimer = setInterval(() => {

        stepIndex++;

        if (stepIndex < analysisSteps.length) {

            loadingText.textContent =
                analysisSteps[stepIndex];

        }

    }, 850);


    // Preserve existing analysis delay
    await new Promise(resolve =>
        setTimeout(resolve, 4500)
    );

    clearInterval(stepTimer);


    /* =================================================
       EXISTING RISK ENGINE
       DO NOT CHANGE THE SCORING LOGIC
       ================================================= */

    const result =
        analyzeInput(
            input,
            currentType
        );


    loading.style.display = "none";

    displayResult(result);

});


/* =====================================================
   DISPLAY RESULT
   ===================================================== */

function displayResult(result) {

    resultSection.style.display = "block";


    /* ================= RESET ANIMATION ================= */

    riskScore.textContent = "0";

    riskLevel.classList.remove("risk-level-animate");


    /* ================= ANIMATED SCORE ================= */

    animateRiskScore(result.score);


    /* ================= RISK LEVEL ================= */

    riskLevel.textContent =
        result.level;


    if (result.level === "HIGH") {

        riskLevel.style.color =
            "#ef4444";

        riskSummary.textContent =
            "High-risk indicators were detected. Avoid interacting with this content.";

    }

    else if (result.level === "MEDIUM") {

        riskLevel.style.color =
            "#f59e0b";

        riskSummary.textContent =
            "Some suspicious indicators were detected. Verify before taking action.";

    }

    else {

        riskLevel.style.color =
            "#16a34a";

        riskSummary.textContent =
            "No major suspicious indicators were detected.";

    }


    /* ================= ANIMATE RISK LEVEL ================= */

    animateRiskLevel();


    /* =====================================================
       REASONS
       ===================================================== */

    riskReasons.innerHTML = "";

    result.reasons.forEach(reason => {

        const li =
            document.createElement("li");

        li.textContent =
            reason;

        riskReasons.appendChild(li);

    });


    /* =====================================================
       RECOMMENDATIONS
       ===================================================== */

    recommendations.innerHTML = "";

    result.recommendations.forEach(item => {

        const li =
            document.createElement("li");

        li.textContent =
            item;

        recommendations.appendChild(li);

    });


    /* =====================================================
       SMOOTH SCROLL
       ===================================================== */

    resultSection.scrollIntoView({

        behavior: "smooth",

        block: "start"

    });

}


/* =====================================================
   END OF CYBERSAFE ANALYZER
   ===================================================== */
