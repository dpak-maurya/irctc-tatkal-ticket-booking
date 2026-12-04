import Logger from './logger';
import extractTextFromImage from './ocr-reader';
import { startRun, resumeLatestRun, logStep, markTime, setResult, endRun, flushRun, currentStage } from './bookingLog';
import { watchIrctcResponses, recordMessage, failureSince, isBlocked, markBlocked } from './irctcResponses';
import { setControl, notify } from './extensionStatus';


let automationStatus = false;
let username = '';
let password = '';
let targetTime ='10:00:00'
let searchSecondsBefore = 30;
let passengerList = [];
let infantList = [];
let showInfant = false;
let masterData = false;
let passengerNames = '';
let trainNumber = '';
let from = '';
let to = '';
let quotaType = '';
let isOpeningDayBooking = false;
let accommodationClass = '';
let dateString = '';
let refreshTime = 5000; // 5 seconds;
let paymentType = 'BHIM/UPI'; // Rs 20 chargs for bhim/upi, Rs 30 for cards / net banking / wallets
let paymentMethod = 'BHIM/ UPI/ USSD';   // or IRCTC eWallet
let paymentProvider = 'PAYTM'; // paytm, amazon 
let autoPay = false;  // auto click on pay button
let autoProcessPopup = false;
let mobileNumber = '';
let autoUpgradation = false;
let confirmberths = false;
let travelInsuranceOpted = 'yes';
let autoSolveCaptcha = false;
let autoSubmitCaptcha = false;
let preferredLanguage = 'English';

const STORAGE_KEY = 'tatkalTicketBookingFormData';

// IRCTC hasn't shown a captcha for months, so look once and don't wait: a 3 s
// wait here cost 3 s on the review page (23 Nov run). The prompt stays as a
// fallback if a captcha is already on the page.
const CAPTCHA_WAIT_TIME = 0;
// The payment page mounts its tiles a moment after the component itself.
const PAYMENT_OPTIONS_WAIT_TIME = 10000;
// IRCTC opens its No Food confirmation straight after the checkbox is ticked.
const NO_FOOD_DIALOG_WAIT_TIME = 2000;
// Booking times are IST whatever the device's time zone.
const IST_OFFSET_MS = 330 * 60 * 1000;
// The first availability request leaves this long after the window opens, so
// it reaches IRCTC just after the opening second (clocks agree within ~0.4 s).
const OPENING_CLICK_DELAY_MS = 500;
// Just after opening, check again sooner than the normal refresh interval.
const FAST_REFRESH_WINDOW_MS = 15000;
const FAST_REFRESH_MS = 2000;

const defaultSettings = {
  automationStatus: false,
  username: '',
  password: '',
  targetTime: '10:00:00',
  searchSecondsBefore: 30,
  passengerList: [],
  infantList: [],
  showInfant: false,
  masterData: false,
  passengerNames: [],
  trainNumber: '',
  from: '',
  to: '',
  quotaType: '',
  isOpeningDayBooking: false,
  accommodationClass: '',
  dateString: '',
  refreshTime: 5000,
  paymentType: 'BHIM/UPI',
  paymentMethod: 'BHIM/ UPI/ USSD',
  paymentProvider: 'PAYTM',
  autoPay: false,
  autoProcessPopup: false,
  mobileNumber:'',
  autoUpgradation:false,
  confirmberths:false,
  travelInsuranceOpted:'yes',
  autoSolveCaptcha:false,
  autoSubmitCaptcha:false,
  preferredLanguage:'English'
};


var intervalId;
let trainFoundAtPosition = -1;
let bookNowClickedAt = 0;
let mutationCompletionCounter = 0;
let copyPassengerNames = '';

// --- DOM Selectors (overridable via Selector Editor in options page) ---

let APP_HEADER = 'app-header';

// Login Element 
let LOGIN_BUTTON = 'app-header a.loginText';
let LOGIN_COMPONENT = 'app-login';
let LOGIN_USERID = 'input[formcontrolname="userid"]';
let LOGIN_PASSWORD = 'input[formcontrolname="password"]';
let LOGIN_CAPTCHA_IMAGE = 'app-captcha .captcha-img';
let LOGIN_CAPTCHA_INPUT = 'app-captcha #captcha';

// Search Journey Element
let JOURNEY_INPUT_COMPONENT = 'app-jp-input';
let ORIGIN_STATION_CODE = 'input#origin, #origin input';
let DESTINATION_STATION_CODE = 'input#destination, #destination input';
let STATION_CODE_LIST = '.ui-autocomplete-items li';
let JOURNEY_QUOTA = '#journeyQuota>div';
let JOURNEY_QUOTA_LIST = '#journeyQuota p-dropdownitem span';
let JOURNEY_DATE = 'input#jDate, #jDate input';
let CURRENT_TIME = 'app-header .h_head1>span strong';
let JOURNEY_SEARCH_BUTTON = 'app-jp-input button[type="submit"].search_btn';

// Modify Search Train Element 
let MODIFY_SEARCH_COMPONENT = 'app-modify-search';
let MODIFY_JOURNEY_DATE = 'input#journeyDate, #journeyDate input';

// TRAIN LIST 
let TRAIN_LIST_COMPONENT = 'app-train-list';
let TRAIN_COMPONENT = 'app-train-avl-enq';
let FIND_TRAIN_NUMBER = 'app-train-avl-enq .train-heading';
let AVAILABLE_CLASS = '.pre-avl';
let SELECTED_CLASS_TAB = 'p-tabmenu li[role="tab"][aria-selected="true"][aria-expanded="true"] a>div';
let BOOK_NOW_BUTTON = 'button.btnDefault.train_Search';
let BUTTON_DISABLE_CLASS = 'disable-book';
let LINK_INSERTED = '.link.ng-star-inserted';
let LOADING_OVERLAY = 'div.my-loading';
let IRCTC_TOAST = 'p-toast .ui-toast-message';
let BOOKING_CONFIRMATION = 'app-booking-confirmation';
let BOOKING_FAILED = 'app-booking-failed';
let AVAILABILITY_ERROR = 'p-toast .ui-toast-detail, app-train-avl-enq div.col-xs-12:not(:has(*))';

// POP UP
let DIALOG_FROM = 'p-confirmdialog[key="tofrom"]';
let DIALOG_ACCEPT = '.ui-confirmdialog-acceptbutton';
let DIALOG_COMPONENT = 'p-dialog';
let LANGUAGE_BUTTON = 'button[aria-label*="Please select your preferred language"]';

// Pasenger Input
let PASSENGER_APP_COMPONENT = 'app-passenger-input';
let PASSENGER_COMPONENT = 'app-passenger';
let PASSENGER_NEXT_ROW = 'app-passenger-input p-panel .prenext';
let PASSENGER_NEXT_ROW_TEXT = '+ Add Passenger';
let PASSENGER_INFANT_ADD_BTN_TEXT = '+ Add Infant Without Berth';
let PASSENGER_INFANT_COMPONENT = 'app-infant';
let PASSENGER_INFANT_NAME_INPUT = 'input[formcontrolname="name"]';
let PASSENGER_INFANT_AGE_SELECT = 'select[formcontrolname="age"]';
let PASSENGER_INFANT_GENDER_SELECT = 'select[formcontrolname="gender"]';
let PASSENGER_REMOVE_ROW = 'app-passenger-input p-panel a.fa-remove';
let PASSENGER_INPUT_COMPONENT = 'app-passenger-input';
let PASSENGER_NAME_INPUT = 'p-autocomplete input';
let PASSENGER_NAME_LIST = '.ui-autocomplete-items li';
let PASSENGER_AGE_INPUT = 'input[formcontrolname="passengerAge"]';
let PASSENGER_GENDER_INPUT = 'select[formcontrolname="passengerGender"]';
let PASSENGER_BERTH_CHOICE = 'select[formcontrolname="passengerBerthChoice"]';
let PASSENGER_FOOD_CHOICE = 'select[formcontrolname="passengerFoodChoice"]';
let PASSENGER_MOBILE_NUMBER = 'mobileNumber';
let PASSENGER_PREFERENCE_AUTOUPGRADATION = 'autoUpgradation';
let PASSENGER_PREFERENCE_CONFIRMBERTHS = 'confirmberths';
let PASSENGER_PREFERENCE_NOFOOD = 'input[formcontrolname="noFood"]';
let PASSENGER_NO_FOOD_DIALOG = 'p-confirmdialog .ui-confirmdialog';
let PASSENGER_NO_FOOD_DIALOG_OK_TEXT = 'OK';
let PASSENGER_PREFERENCE_TRAVELINSURANCEOPTED = 'input[type="radio"][name="travelInsuranceOpted-0"]';
let PASSENGER_SUBMIT_BUTTON = 'app-passenger-input button.btnDefault.train_Search';
let PASSENGER_PAYMENT_TYPE = 'p-radiobutton[name="paymentType"] input';

// Review Ticket and Fill Captcha
let REVIEW_COMPONENT = 'app-review-booking';
let REVIEW_TRAIN_HEADER = 'app-train-header';
let REVIEW_CAPTCHA_IMAGE = 'app-captcha .captcha-img';
let REVIEW_CAPTCHA_INPUT = 'captcha';
let REVIEW_AVAILABLE = '.AVAILABLE';
let REVIEW_WAITING = '.WL';
let REVIEW_SUBMIT_BUTTON = 'app-review-booking button.btnDefault.train_Search';

// Payment Details
let PAYMENT_COMPONENT = 'app-payment-options';
let PAYMENT_TYPE = '#pay-type .bank-type';
let PAYMENT_METHOD = '#pay-type .bank-type';
let PAYMENT_PROVIDER = '#bank-type .bank-text, #bank-type .pay_tax_text';
let PAY_BUTTON ='button.btn-primary.ng-star-inserted';
let PAY_BUTTON_TEXT = 'Pay & Book ';


let EWALLET_IRCTC_DEFAULT = 'E-Wallet';
let EWALLET_COMPONENT = 'app-ewallet-confirm';
let EWALLET_BUTTON_LIST = 'button.mob-bot-btn.search_btn';
let EWALLET_CONFIRM_BUTTON_TEXT = 'CONFIRM';

// --- Selector Override System ---
// Loads user-customized selectors from chrome.storage and applies them
// This allows users to fix broken selectors when IRCTC changes their HTML

const CUSTOM_SELECTORS_STORAGE_KEY = 'customDomSelectors';

const SELECTOR_VAR_MAP = {
  APP_HEADER: (v) => { APP_HEADER = v; },
  LOGIN_BUTTON: (v) => { LOGIN_BUTTON = v; },
  LOGIN_COMPONENT: (v) => { LOGIN_COMPONENT = v; },
  LOGIN_USERID: (v) => { LOGIN_USERID = v; },
  LOGIN_PASSWORD: (v) => { LOGIN_PASSWORD = v; },
  LOGIN_CAPTCHA_IMAGE: (v) => { LOGIN_CAPTCHA_IMAGE = v; },
  LOGIN_CAPTCHA_INPUT: (v) => { LOGIN_CAPTCHA_INPUT = v; },
  JOURNEY_INPUT_COMPONENT: (v) => { JOURNEY_INPUT_COMPONENT = v; },
  ORIGIN_STATION_CODE: (v) => { ORIGIN_STATION_CODE = v; },
  DESTINATION_STATION_CODE: (v) => { DESTINATION_STATION_CODE = v; },
  STATION_CODE_LIST: (v) => { STATION_CODE_LIST = v; },
  JOURNEY_QUOTA: (v) => { JOURNEY_QUOTA = v; },
  JOURNEY_QUOTA_LIST: (v) => { JOURNEY_QUOTA_LIST = v; },
  JOURNEY_DATE: (v) => { JOURNEY_DATE = v; },
  CURRENT_TIME: (v) => { CURRENT_TIME = v; },
  JOURNEY_SEARCH_BUTTON: (v) => { JOURNEY_SEARCH_BUTTON = v; },
  MODIFY_SEARCH_COMPONENT: (v) => { MODIFY_SEARCH_COMPONENT = v; },
  MODIFY_JOURNEY_DATE: (v) => { MODIFY_JOURNEY_DATE = v; },
  TRAIN_LIST_COMPONENT: (v) => { TRAIN_LIST_COMPONENT = v; },
  TRAIN_COMPONENT: (v) => { TRAIN_COMPONENT = v; },
  FIND_TRAIN_NUMBER: (v) => { FIND_TRAIN_NUMBER = v; },
  AVAILABLE_CLASS: (v) => { AVAILABLE_CLASS = v; },
  SELECTED_CLASS_TAB: (v) => { SELECTED_CLASS_TAB = v; },
  BOOK_NOW_BUTTON: (v) => { BOOK_NOW_BUTTON = v; },
  BUTTON_DISABLE_CLASS: (v) => { BUTTON_DISABLE_CLASS = v; },
  LINK_INSERTED: (v) => { LINK_INSERTED = v; },
  LOADING_OVERLAY: (v) => { LOADING_OVERLAY = v; },
  IRCTC_TOAST: (v) => { IRCTC_TOAST = v; },
  BOOKING_CONFIRMATION: (v) => { BOOKING_CONFIRMATION = v; },
  BOOKING_FAILED: (v) => { BOOKING_FAILED = v; },
  AVAILABILITY_ERROR: (v) => { AVAILABILITY_ERROR = v; },
  DIALOG_FROM: (v) => { DIALOG_FROM = v; },
  DIALOG_ACCEPT: (v) => { DIALOG_ACCEPT = v; },
  DIALOG_COMPONENT: (v) => { DIALOG_COMPONENT = v; },
  LANGUAGE_BUTTON: (v) => { LANGUAGE_BUTTON = v; },
  PASSENGER_APP_COMPONENT: (v) => { PASSENGER_APP_COMPONENT = v; },
  PASSENGER_COMPONENT: (v) => { PASSENGER_COMPONENT = v; },
  PASSENGER_NEXT_ROW: (v) => { PASSENGER_NEXT_ROW = v; },
  PASSENGER_NEXT_ROW_TEXT: (v) => { PASSENGER_NEXT_ROW_TEXT = v; },
  PASSENGER_INFANT_ADD_BTN_TEXT: (v) => { PASSENGER_INFANT_ADD_BTN_TEXT = v; },
  PASSENGER_INFANT_COMPONENT: (v) => { PASSENGER_INFANT_COMPONENT = v; },
  PASSENGER_INFANT_NAME_INPUT: (v) => { PASSENGER_INFANT_NAME_INPUT = v; },
  PASSENGER_INFANT_AGE_SELECT: (v) => { PASSENGER_INFANT_AGE_SELECT = v; },
  PASSENGER_INFANT_GENDER_SELECT: (v) => { PASSENGER_INFANT_GENDER_SELECT = v; },
  PASSENGER_REMOVE_ROW: (v) => { PASSENGER_REMOVE_ROW = v; },
  PASSENGER_INPUT_COMPONENT: (v) => { PASSENGER_INPUT_COMPONENT = v; },
  PASSENGER_NAME_INPUT: (v) => { PASSENGER_NAME_INPUT = v; },
  PASSENGER_NAME_LIST: (v) => { PASSENGER_NAME_LIST = v; },
  PASSENGER_AGE_INPUT: (v) => { PASSENGER_AGE_INPUT = v; },
  PASSENGER_GENDER_INPUT: (v) => { PASSENGER_GENDER_INPUT = v; },
  PASSENGER_BERTH_CHOICE: (v) => { PASSENGER_BERTH_CHOICE = v; },
  PASSENGER_FOOD_CHOICE: (v) => { PASSENGER_FOOD_CHOICE = v; },
  PASSENGER_MOBILE_NUMBER: (v) => { PASSENGER_MOBILE_NUMBER = v; },
  PASSENGER_PREFERENCE_AUTOUPGRADATION: (v) => { PASSENGER_PREFERENCE_AUTOUPGRADATION = v; },
  PASSENGER_PREFERENCE_CONFIRMBERTHS: (v) => { PASSENGER_PREFERENCE_CONFIRMBERTHS = v; },
  PASSENGER_PREFERENCE_NOFOOD: (v) => { PASSENGER_PREFERENCE_NOFOOD = v; },
  PASSENGER_NO_FOOD_DIALOG: (v) => { PASSENGER_NO_FOOD_DIALOG = v; },
  PASSENGER_NO_FOOD_DIALOG_OK_TEXT: (v) => { PASSENGER_NO_FOOD_DIALOG_OK_TEXT = v; },
  PASSENGER_PREFERENCE_TRAVELINSURANCEOPTED: (v) => { PASSENGER_PREFERENCE_TRAVELINSURANCEOPTED = v; },
  PASSENGER_SUBMIT_BUTTON: (v) => { PASSENGER_SUBMIT_BUTTON = v; },
  PASSENGER_PAYMENT_TYPE: (v) => { PASSENGER_PAYMENT_TYPE = v; },
  REVIEW_COMPONENT: (v) => { REVIEW_COMPONENT = v; },
  REVIEW_TRAIN_HEADER: (v) => { REVIEW_TRAIN_HEADER = v; },
  REVIEW_CAPTCHA_IMAGE: (v) => { REVIEW_CAPTCHA_IMAGE = v; },
  REVIEW_CAPTCHA_INPUT: (v) => { REVIEW_CAPTCHA_INPUT = v; },
  REVIEW_AVAILABLE: (v) => { REVIEW_AVAILABLE = v; },
  REVIEW_WAITING: (v) => { REVIEW_WAITING = v; },
  REVIEW_SUBMIT_BUTTON: (v) => { REVIEW_SUBMIT_BUTTON = v; },
  PAYMENT_COMPONENT: (v) => { PAYMENT_COMPONENT = v; },
  PAYMENT_TYPE: (v) => { PAYMENT_TYPE = v; },
  PAYMENT_METHOD: (v) => { PAYMENT_METHOD = v; },
  PAYMENT_PROVIDER: (v) => { PAYMENT_PROVIDER = v; },
  PAY_BUTTON: (v) => { PAY_BUTTON = v; },
  PAY_BUTTON_TEXT: (v) => { PAY_BUTTON_TEXT = v; },
  EWALLET_IRCTC_DEFAULT: (v) => { EWALLET_IRCTC_DEFAULT = v; },
  EWALLET_COMPONENT: (v) => { EWALLET_COMPONENT = v; },
  EWALLET_BUTTON_LIST: (v) => { EWALLET_BUTTON_LIST = v; },
  EWALLET_CONFIRM_BUTTON_TEXT: (v) => { EWALLET_CONFIRM_BUTTON_TEXT = v; },
};

async function loadSelectorOverrides() {
  return new Promise((resolve) => {
    chrome.storage.local.get(CUSTOM_SELECTORS_STORAGE_KEY, (result) => {
      const overrides = result[CUSTOM_SELECTORS_STORAGE_KEY] || {};
      const overrideKeys = Object.keys(overrides);
      if (overrideKeys.length > 0) {
        Logger.info('Loading selector overrides:', overrideKeys);
        for (const key of overrideKeys) {
          if (SELECTOR_VAR_MAP[key] && overrides[key]) {
            Logger.info(`Applying override for ${key}:`, overrides[key]);
            SELECTOR_VAR_MAP[key](overrides[key]);
          }
        }
      }
      resolve();
    });
  });
}

// Enable/disable logging based on storage setting
chrome.storage.local.get('debugMode', function(result) {
  if (result.debugMode) {
    Logger.enable();
  } else {
    Logger.disable();
  }
});

// Define a function to wait for an element to appear on the page
async function waitForElementToAppear(selector, timeoutMs = 0) {
  Logger.info('Waiting for element:', selector, timeoutMs > 0 ? `(timeout: ${timeoutMs}ms)` : '');
  const startTime = Date.now();
  
  return new Promise((resolve) => {
    const interval = setInterval(() => {
      try {
        if (!selector || typeof selector !== 'string') {
          Logger.error('Invalid selector passed to waitForElementToAppear:', selector);
          clearInterval(interval);
          resolve(false);
          return;
        }
        
        const element = document.querySelector(selector);
        if (element) {
          clearInterval(interval);
          const endTime = Date.now();
          Logger.info(
            'Element loaded:',
            selector,
            'Time taken:',
            endTime - startTime,
            'ms'
          );
          resolve(true);
        } else if (timeoutMs > 0 && (Date.now() - startTime) > timeoutMs) {
          clearInterval(interval);
          Logger.info('Wait timed out for element:', selector);
          resolve(false);
        }
      } catch (e) {
        Logger.error('Error in waitForElementToAppear interval:', e);
        clearInterval(interval);
        resolve(false);
      }
    }, 100);
  });
}

async function waitForElementToDisappear(element, timeoutMs = 5000) {
  if (!element || !document.contains(element)) return Promise.resolve();
  
  return new Promise((resolve) => {
    let timeoutId;
    const observer = new MutationObserver(() => {
      if (!document.contains(element)) {
        observer.disconnect();
        if (timeoutId) clearTimeout(timeoutId);
        Logger.info('Element disappeared');
        resolve();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    
    if (timeoutMs > 0) {
      timeoutId = setTimeout(() => {
        observer.disconnect();
        Logger.warn('Wait timed out for element to disappear');
        resolve();
      }, timeoutMs);
    }
  });
}

// IRCTC keeps some fields in the DOM without painting them; unrendered counts as
// absent (issue #94).
function isElementVisible(element) {
  if (!element) return false;
  return element.offsetParent !== null || element.getClientRects().length > 0;
}

// Poll `check` until truthy, else give up and return null - for stages where
// "absent" is a valid answer.
async function waitForCondition(check, timeoutMs, pollMs = 200) {
  const startTime = Date.now();

  for (;;) {
    const result = check();
    if (result) return result;
    if (Date.now() - startTime >= timeoutMs) return null;
    await delay(pollMs);
  }
}

// Needs both image and a visible input. Resolves to null instead of waiting
// forever, since IRCTC often serves no captcha now (issue #94).
async function waitForUsableCaptcha(getImage, getInput, timeoutMs = CAPTCHA_WAIT_TIME) {
  return waitForCondition(() => {
    const image = getImage();
    const input = getInput();
    return image && isElementVisible(input) ? { image, input } : null;
  }, timeoutMs);
}

// Function to convert month abbreviation to number
function monthToNumber(month) {
  const monthMap = {
    'Jan': '01', 'Feb': '02', 'Mar': '03', 'Apr': '04', 'May': '05', 'Jun': '06',
    'Jul': '07', 'Aug': '08', 'Sep': '09', 'Oct': '10', 'Nov': '11', 'Dec': '12'
  };
  return monthMap[month];
}
// Function to introduce a small delay
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// --- GHOST CURSOR UTILITIES ---
window.virtualCursor = window.virtualCursor || { 
  x: Math.random() * window.innerWidth, 
  y: Math.random() * window.innerHeight,
  isActive: false
};

async function moveMouseTo(element) {
  if (!element) return;
  window.virtualCursor.isActive = true;
  
  const rect = element.getBoundingClientRect();
  
  // Humans rarely click the exact dead-center pixel. Add a random offset 
  // confined within the inner 60% of the element's bounding box.
  const offsetX = (Math.random() - 0.5) * (rect.width * 0.6);
  const offsetY = (Math.random() - 0.5) * (rect.height * 0.6);
  
  const targetX = rect.left + rect.width / 2 + offsetX;
  const targetY = rect.top + rect.height / 2 + offsetY;
  
  const steps = 5;
  const stepX = (targetX - window.virtualCursor.x) / steps;
  const stepY = (targetY - window.virtualCursor.y) / steps;
  
  for (let i = 1; i <= steps; i++) {
    window.virtualCursor.x += stepX + (Math.random() - 0.5) * 5; // slight jitter
    window.virtualCursor.y += stepY + (Math.random() - 0.5) * 5;
    
    document.dispatchEvent(new MouseEvent('mousemove', {
      view: window,
      bubbles: true,
      cancelable: true,
      clientX: window.virtualCursor.x,
      clientY: window.virtualCursor.y
    }));
    await delay(10);
  }
  
  window.virtualCursor.x = targetX;
  window.virtualCursor.y = targetY;
  window.virtualCursor.isActive = false;
}

async function humanClick(element) {
  if (!element) return;
  await moveMouseTo(element);
  
  const eventOpts = {
    view: window, bubbles: true, cancelable: true,
    clientX: window.virtualCursor.x, clientY: window.virtualCursor.y
  };
  
  element.dispatchEvent(new MouseEvent('mouseover', eventOpts));
  await delay(10);
  element.dispatchEvent(new MouseEvent('mousedown', eventOpts));
  await delay(10);
  element.dispatchEvent(new MouseEvent('mouseup', eventOpts));
  await delay(10);
  
  // Finally, trigger native click
  element.click(); 
}

// Background idle heartbeat
if (!window.heartbeatStarted) {
  window.heartbeatStarted = true;
  const jitter = () => {
    if (!window.virtualCursor.isActive) {
      window.virtualCursor.x += (Math.random() - 0.5) * 30;
      window.virtualCursor.y += (Math.random() - 0.5) * 30;
      
      window.virtualCursor.x = Math.max(10, Math.min(window.innerWidth - 10, window.virtualCursor.x));
      window.virtualCursor.y = Math.max(10, Math.min(window.innerHeight - 10, window.virtualCursor.y));
      
      document.dispatchEvent(new MouseEvent('mousemove', {
        view: window, bubbles: true, cancelable: true,
        clientX: window.virtualCursor.x, clientY: window.virtualCursor.y
      }));
    }
    setTimeout(jitter, 200 + Math.random() * 400);
  };
  setTimeout(jitter, 1000);
}
// --- END GHOST CURSOR ---

// Function to check if searchText exists in text
function textIncludes(text, searchText) {
  return text.trim().toLowerCase().includes(searchText.trim().toLowerCase());
}
function scrollToElement(element) {
  return new Promise((resolve) => {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // Wait for a brief moment for the scroll animation to complete
    setTimeout(resolve, 1000);
  });
}
async function simulateTyping(element, text) {
  if (!element) return;

  // Focus the element realistically using humanClick
  await humanClick(element);
  await delay(20);

  // Use the native HTMLInputElement setter to bypass Angular's property interception.
  // Angular overrides the 'value' property on form inputs; using the native setter
  // ensures the DOM value is set cleanly before we dispatch events.
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype, 'value'
  ).set;
  nativeInputValueSetter.call(element, text);

  // Dispatch 'input' event — Angular's DefaultValueAccessor listens for this
  // to update the reactive form model. No composition events needed.
  element.dispatchEvent(new Event('input', { bubbles: true }));

  // Dispatch 'change' event as a fallback for non-reactive form listeners
  element.dispatchEvent(new Event('change', { bubbles: true }));

  // Trigger blur to finalize and trigger validation
  element.dispatchEvent(new Event('blur', { bubbles: true }));
}
// async function fillLoginCaptcha() {
//   // Find the captcha input element
//   var captchaInput = document.querySelector(LOGIN_CAPTCHA_INPUT);

//   // Scroll the captcha input field into view smoothly
//   if (captchaInput) {
//     await scrollToElement(captchaInput);
//   }
//   var captchaValue = prompt('Please enter the Captcha:');

//   // Fill the captcha input field with the provided value
//   if (captchaInput && captchaValue) {
//     await simulateTyping(captchaInput, captchaValue);
//     await delay(50);
//   }
// }

async function clickLoginSubmit(loginModal) {
  const signInButton = loginModal.querySelector('button[type="submit"]');

  if (signInButton) {
    await humanClick(signInButton);
  } else {
    Logger.warn('Sign in button not found on the login form.');
  }
}

async function fillLoginCaptcha(loginModal, { image: captchaImage, input: captchaInput }) {
  // Scroll the captcha input field into view smoothly
  await scrollToElement(captchaInput);

  Logger.info('autoSolveCaptcha,autoSubmitCaptcha',autoSolveCaptcha,autoSubmitCaptcha);
  // Check if autoSolveCaptcha is enabled
  if (autoSolveCaptcha) {
    // Extract text from captcha image using OCR
    let captchaText = await extractTextFromImage(captchaImage.src);
    Logger.info("Captcha text:",captchaText);

    // Fill the captcha input field with the extracted value
    await simulateTyping(captchaInput, captchaText);
    await delay(50);
    if (autoSubmitCaptcha) {
      await clickLoginSubmit(loginModal);
    }
  } else {
    // Prompt user with the extracted text (allowing edits)
    let userInput = prompt("Please enter the Captcha:");
    if (userInput) {
        await simulateTyping(captchaInput, userInput);
        await delay(50);
        await clickLoginSubmit(loginModal);
    }
  }
}

// Function to Login
async function login() {
  let loginButton = document.querySelector(LOGIN_BUTTON);
  if(loginButton){
    await humanClick(loginButton);
  }
  
  // Wait for the login component and specific input field to be present
  await waitForElementToAppear(LOGIN_COMPONENT);
  const userFieldFound = await waitForElementToAppear(LOGIN_USERID, 5000);
  
  if (!userFieldFound) {
    Logger.error('Login UserID field not found within 5 seconds. Check selector:', LOGIN_USERID);
    return;
  }
  
  await delay(200); // Give Angular a moment to stabilize the form

  let loginModal = document.querySelector(LOGIN_COMPONENT);
  if (!loginModal) {
    Logger.error('Login modal not found after wait');
    return;
  }

  const usernameInput = loginModal.querySelector(LOGIN_USERID);
  const passwordInput = loginModal.querySelector(LOGIN_PASSWORD);

  if (!usernameInput || !passwordInput) {
    Logger.warn('Username or Password input not found inside the modal despite wait');
    return;
  }

  Logger.info('Filling credentials. User:', username, 'Password provided:', !!password);
  await simulateTyping(usernameInput, username);
  await simulateTyping(passwordInput, password);

  if(username && password){
    // IRCTC no longer serves a captcha on every login. Wait briefly for a
    // usable one and sign in directly when the form does not have it (#94).
    const captcha = await waitForUsableCaptcha(
      () => document.querySelector(LOGIN_CAPTCHA_IMAGE),
      () => loginModal.querySelector(LOGIN_CAPTCHA_INPUT)
    );

    if (captcha) {
      logStep('login', 'info', 'Login captcha shown.');
      await fillLoginCaptcha(loginModal, captcha);
    } else {
      Logger.info('No captcha on the login form. Signing in directly.');
      logStep('login', 'info', 'Signing in (no captcha).');
      await clickLoginSubmit(loginModal);
    }
  }
}
async function autoComplete(element, value) {
  // Focus on the autocomplete input to trigger the generation of options
  element.focus();

  // Set the input value
  element.value = value;

  // Simulate an input event to trigger the autocomplete options
  var inputEvent = new Event('input', {
    bubbles: true,
    cancelable: true,
  });
  element.dispatchEvent(inputEvent);

  // Wait for a short delay to ensure the options are generated
  await delay(600);

  var firstItem = document.querySelector(STATION_CODE_LIST);
  if (firstItem) {
    await humanClick(firstItem);
  }
}
async function typeDate(element, mydate) {
  if (!element) return;

  // Trigger focus event
  element.dispatchEvent(new Event('focus', { bubbles: true }));

  // Clear the input field
  element.value = '';

  // Trigger input event after clearing the input field
  element.dispatchEvent(new Event('input', { bubbles: true }));

  // Iterate over each character of the date string and type it
  for (const char of mydate) {
    // Set the value of the input field to the current character
    element.value += char;

    // Trigger input event after typing each character
    element.dispatchEvent(new Event('input', { bubbles: true }));

    // Trigger keydown event with the current character
    element.dispatchEvent(new KeyboardEvent('keydown', { key: char }));

    // Wait for a short delay before typing the next character
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  // Trigger blur event to simulate losing focus
  element.dispatchEvent(new Event('blur', { bubbles: true }));
}
async function selectQuota(element,value) {

   await humanClick(element);

   // Simulate an onChange event to trigger the autocomplete options
   var inputEvent = new Event('onChange', {
     bubbles: true,
     cancelable: true,
   });

   element.dispatchEvent(inputEvent);

   await delay(500);

  // Get all list items within the autocomplete dropdown
  var listItems = document.querySelectorAll(JOURNEY_QUOTA_LIST);

  // Loop through each list item
  for (let item of listItems) {
    // Get the text content of the list item
    const itemText = item.textContent.trim();

    // Check if the text content contains the name substring (case-insensitive)
    if (itemText.toLowerCase().includes(value.toLowerCase())) {
      // Select the list item by simulating a click
      await humanClick(item);
      break;
    }
  }
}
// Function to wait for the app-login element to disappear
async function waitForAppLoginToDisappear() {
  // Select the app-login element
  const appLogin = document.querySelector(LOGIN_COMPONENT);

  // If the app-login element is not found, return immediately
  if (!appLogin) {
    return;
  }

  // Create a promise to track the disappearance of the app-login element
  return new Promise((resolve, reject) => {
    // Create a mutation observer to watch for changes in the DOM
    const observer = new MutationObserver((mutationsList, observer) => {
      // Check if the app-login element is still in the DOM
      if (!document.contains(appLogin)) {
        // If the app-login element has been removed, resolve the promise
        Logger.info('app-login disappear');
        resolve();
        // Disconnect the observer
        observer.disconnect();
      }
    });

    // Start observing changes in the DOM, targeting the removal of the app-login element
    observer.observe(document.body, { childList: true, subtree: true });
  });
}
// Function to fill Journey Details
function shouldUseTimedSearch() {
  return ['TATKAL', 'PREMIUM TATKAL'].includes(quotaType) ||
    (quotaType === 'GENERAL' && isOpeningDayBooking);
}

async function searchTrain(){
  let journeyInput = document.querySelector(JOURNEY_INPUT_COMPONENT);
  let origin = journeyInput.querySelector(ORIGIN_STATION_CODE);
  let destination = journeyInput.querySelector(DESTINATION_STATION_CODE);
  let quota = journeyInput.querySelector(JOURNEY_QUOTA);
  let jDate = journeyInput.querySelector(JOURNEY_DATE);

  await autoComplete(origin,from);
  await autoComplete(destination,to);
  await typeDate(jDate,dateString);
  await selectQuota(quota,quotaType);
}
// Function to update Journey Details
async function modifySearchTrain(){
  let journeyInput = document.querySelector(MODIFY_SEARCH_COMPONENT);
  let origin = journeyInput.querySelector(ORIGIN_STATION_CODE);
  let destination = journeyInput.querySelector(DESTINATION_STATION_CODE);
  let quota = journeyInput.querySelector(JOURNEY_QUOTA);
  let jDate = journeyInput.querySelector(MODIFY_JOURNEY_DATE);

  await autoComplete(origin,from);
  await autoComplete(destination,to);
  await typeDate(jDate,dateString);
  await selectQuota(quota,quotaType);
  const searchButton = journeyInput.querySelector('button[type="submit"]');
  await humanClick(searchButton);
}
async function callSearchTrainComponent(){
  let journeyComponent = document.querySelector(JOURNEY_INPUT_COMPONENT);

  if(journeyComponent){
    await searchTrain();
  }
  else{
    await modifySearchTrain();
  }
}
async function findRootTrain() {
  await delay(500);
  const trainHeadingElements = document.querySelectorAll(FIND_TRAIN_NUMBER);

  if (!trainHeadingElements || !trainHeadingElements.length) {
    Logger.warn('No Available Trains');
    logStep('trainList', 'error', 'The search returned no trains.');
    endRun('stopped', 'The search returned no trains.');
    return null;
  }

  let rootElement = null;
  for (let i = 0; i < trainHeadingElements.length; i++) {
    const trainHeadingElement = trainHeadingElements[i];
    if (textIncludes(trainHeadingElement.textContent, trainNumber)) {
      rootElement = trainHeadingElement.closest(TRAIN_COMPONENT);
      Logger.info('Found train number:', trainNumber);
      trainFoundAtPosition = i;
      break;
    }
  }

  if (!rootElement) {
    Logger.warn('No train found for train number:', trainNumber);
    logStep('trainList', 'error', `Train ${trainNumber} is not in the search results. Check the date and station codes.`);
    endRun('stopped', `Train ${trainNumber} is not in the search results.`);
    return null;
  }
  return rootElement;
}
// --- Train list: seat checks and Book Now ---------------------------------

// Pauses between tries when IRCTC's server fails a step: "Unable to perform this
// transaction" (HTTP 502/503/504) or "High Load". Growing pauses ease off a busy
// server and keep the request count low; after the last one the script stops
// asking and leaves the page to you.
const RETRY_PAUSES_MS = [1000, 2000, 3000, 5000, 8000, 13000, 20000, 30000];

// The browser marks your own clicks as trusted and the script's as not, so a
// trusted click is how the script knows you have taken over.
let lastUserClick = { at: 0, target: null };
function isUserClick(event) {
  return event.isTrusted;
}
function watchUserClicks() {
  document.addEventListener('click', (event) => {
    if (!isUserClick(event)) return;
    lastUserClick = { at: Date.now(), target: event.target };
    const button = event.target.closest?.(`${TRAIN_LIST_COMPONENT} ${BOOK_NOW_BUTTON}`);
    if (button && textIncludes(button.textContent, 'Book Now')) {
      bookNowClickedAt = Date.now();
      markTime('bookNow');
      logStep('bookNow', 'info', 'You clicked Book Now.');
    }
  }, true);
}
function userClickedSince(since, selector) {
  const { at, target } = lastUserClick;
  return at >= since && !!target?.closest?.(selector);
}
// On the train list: a class, a date, Refresh, Book Now or the search bar.
// Scrolling or clicking empty space doesn't count.
const TRAIN_LIST_CONTROLS = 'button, a, input, select, label, [role="tab"], p-dropdown, p-calendar, p-checkbox';
function userTookOverTrainList(since) {
  return userClickedSince(since, TRAIN_LIST_COMPONENT)
    && !!lastUserClick.target.closest(`${TRAIN_LIST_CONTROLS}, ${AVAILABLE_CLASS}`);
}

// IRCTC's seat cells and class boxes share AVAILABLE_CLASS; a seat cell is
// headed by its date ("Wed, 25 Nov").
const DATE_HEADING = /^[A-Za-z]{3},\s*(\d{1,2})\s+([A-Za-z]{3})/;
function cellHeading(cell) {
  return (cell.querySelector('strong')?.textContent || '').trim();
}
function hasSeatCells(rootElement) {
  return Array.from(rootElement.querySelectorAll(AVAILABLE_CLASS)).some((cell) => DATE_HEADING.test(cellHeading(cell)));
}
function findDateCell(rootElement) {
  const [day, month] = dateString.split('/');
  return Array.from(rootElement.querySelectorAll(AVAILABLE_CLASS)).find((cell) => {
    const match = cellHeading(cell).match(DATE_HEADING);
    return match && match[1].padStart(2, '0') === day && monthToNumber(match[2]) === month;
  }) || null;
}
// Classes read like "Sleeper (SL)": match the code in brackets first, since a
// plain "contains" also finds "EC" in "Economy".
function findByClassName(elements, getName) {
  const list = Array.from(elements);
  const code = `(${accommodationClass.trim().toUpperCase()})`;
  return list.find((element) => getName(element).toUpperCase().includes(code))
    || list.find((element) => textIncludes(getName(element), accommodationClass))
    || null;
}
function findClassBox(rootElement) {
  const boxes = Array.from(rootElement.querySelectorAll(AVAILABLE_CLASS))
    .filter((box) => cellHeading(box) && !DATE_HEADING.test(cellHeading(box)));
  return findByClassName(boxes, cellHeading);
}
// What to click for another seat check: the open class tab once IRCTC shows
// seats; before that (e.g. the first check failed) the class box itself, as
// the first check did. The old code only knew the tab, so after a failed first
// check it "checked again" without clicking anything (23 Nov, 11:00).
function findRecheckTarget(rootElement) {
  return rootElement.querySelector(SELECTED_CLASS_TAB)
    || findByClassName(rootElement.querySelectorAll('p-tabmenu li[role="tab"] a'), (tab) => tab.textContent)
    || findClassBox(rootElement);
}
function findEnabledBookNow(rootElement) {
  const button = rootElement.querySelector(BOOK_NOW_BUTTON);
  return button && !button.classList.contains(BUTTON_DISABLE_CLASS) ? button : null;
}

async function scrollToFoundTrainAndSelectClass(rootElement, since) {
  await scrollToElement(rootElement);

  if (!rootElement.querySelectorAll(AVAILABLE_CLASS).length) {
    Logger.warn('No available classes found.');
    logStep('trainList', 'error', 'No classes shown for the train.');
    endRun('stopped', 'No classes shown for the train.');
    return 'stopped';
  }
  await delay(500);
  const selectedClass = findClassBox(rootElement);
  if (!selectedClass) {
    Logger.warn('No matching accommodation class found:', accommodationClass);
    logStep('trainList', 'error', `Class ${accommodationClass} is not offered on this train.`);
    endRun('stopped', `Class ${accommodationClass} is not offered on this train.`);
    return 'stopped';
  }

  await delay(200);
  const stop = await waitForOpening(() => (isBlocked() ? 'blocked' : userTookOverTrainList(since) ? 'you' : null));
  if (stop) return stop;
  await humanClick(selectedClass);
  markTime('firstCheck');
  logStep('trainList', 'info', shouldUseTimedSearch()
    ? `First seat check sent ${Date.now() - getOpeningTimeMs()} ms after booking opened.`
    : 'First seat check sent.');
  Logger.info('Selected train number:', trainNumber, ', and accommodation class:', accommodationClass);
  return 'clicked';
}
// IRCTC answers availability from a shared copy that it keeps for 30 minutes,
// and prints its age as "Updated ... ago". A reply computed for this request
// carries no age. Logged so a run shows when the data really changed.
function logAvailability(rootElement) {
  const cells = Array.from(rootElement.querySelectorAll(AVAILABLE_CLASS))
    .filter((cell) => DATE_HEADING.test(cellHeading(cell)))
    .map((cell) => Array.from(cell.children, (part) => part.textContent.trim()).join(' '));
  const age = rootElement.textContent.match(/Updated\s+(.+?)\s+ago/);
  Logger.info('Availability:', cells.join(' ; '), '| data age:', age ? age[1] : 'fresh');
  logStep('trainList', 'info', `Seat check: ${cells.join(' ; ')} | data age: ${age ? age[1] : 'fresh'}`);
}
// Text of the error IRCTC shows when an availability request fails, if any.
// The newest one: an older message can still be on screen.
function findAvailabilityError(rootElement) {
  const shown = Array.from(document.querySelectorAll(AVAILABILITY_ERROR)).filter((element) =>
    isElementVisible(element) && element.textContent.trim() &&
    (rootElement.contains(element) || element.closest('p-toast'))).pop();
  return shown ? shown.textContent.trim().replace(/\s+/g, ' ') : '';
}
// Asking again helps with a busy server. It cannot help with a wrong date or
// quota, and it makes things worse while the IP is blocked ("Client IP").
function isWorthRetrying(errorText) {
  if (/client ip/i.test(errorText)) return false;
  return /high load|retry|try again|unable to|temporar|busy|timed? ?out|unavailable|technical/i.test(errorText);
}
// Counts IRCTC's replies: it re-renders the class links when an answer lands.
const observer = new MutationObserver((mutationsList) => {
  for (let mutation of mutationsList) {
    if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
      for (let node of mutation.addedNodes) {
        // Check if node matches the selector. Text and comment nodes (Angular
        // adds comment anchors) have no matches(), so skip anything but elements.
        if (node.nodeType === Node.ELEMENT_NODE && node.matches(LINK_INSERTED)) {
          mutationCompletionCounter++;
          Logger.info('Element refreshed: available accommodation classes');
        }
      }
    }
  }
});

function giveUp(stage, step, reason, tries) {
  logStep(stage, 'error', `${step} kept failing (${reason}); the script stopped after ${tries} tries. ` +
    'Carry on by hand if you like: the script picks up on the next page.');
  setControl('you');
  notify(`IRCTC kept failing: ${step}`,
    `Stopped after ${tries} tries (${reason}). Carry on by hand if you like; the script picks up on the next page.`);
  return 'gave-up';
}
function leaveStepToYou(stage, step) {
  logStep(stage, 'info', `You took over at ${step}: the script stops here and picks up on the next page.`);
  setControl('you');
  return 'you';
}

// Click a step's button and wait for IRCTC's next page. If IRCTC fails the step
// ("Unable to perform this transaction" or "High Load"), click again after a
// growing pause, a few times at most. Never while IRCTC is still working on it,
// once it blocks the connection, or after you click the step yourself.
// Returns 'done' | 'you' | 'blocked' | 'gave-up' | 'ended'.
async function runStep({ stage, step, click, isDone, userTookOver }) {
  for (let tries = 1; ; tries++) {
    // A page can still open while blocked (a reply to a request sent before
    // the block): its step waits for you, since any click would be refused.
    if (isBlocked()) {
      logStep(stage, 'warn', `${step}: IRCTC is still blocking this connection, so the script leaves this step to you.`);
      return 'blocked';
    }
    const clickedAt = Date.now();
    const clicked = await click(tries);
    if (clicked !== true) {
      if (clicked !== 'explained') logStep(stage, 'warn', `${step}: the button isn't there to click; leaving this step to you.`);
      setControl('you');
      return 'you';
    }

    const outcome = await waitForCondition(() => {
      if (isDone()) return 'done';
      if (isBlocked()) return 'blocked';
      if (location.pathname.endsWith('/error')) return 'ended';
      if (userTookOver(clickedAt)) return 'you';
      if (isElementVisible(document.querySelector(LOADING_OVERLAY))) return null;
      return failureSince(step, clickedAt) ? 'failed' : null;
    }, Infinity, 100);
    if (outcome === 'you') return leaveStepToYou(stage, step);
    if (outcome !== 'failed') return outcome;

    const reason = failureSince(step, clickedAt);
    if (tries > RETRY_PAUSES_MS.length) return giveUp(stage, step, reason, tries);
    const pause = RETRY_PAUSES_MS[tries - 1];
    logStep(stage, 'warn', `${step} failed (${reason}); trying again in ${pause / 1000} s (retry ${tries} of ${RETRY_PAUSES_MS.length}).`);
    const stopped = () => (isDone() && 'done') || (isBlocked() && 'blocked') || (userTookOver(clickedAt) && 'you') || null;
    const interrupted = await waitForCondition(stopped, pause, 100)
      // and never click while IRCTC is still working on something
      || await waitForCondition(() => stopped() || (irctcBusy() ? null : 'idle'), Infinity, 100);
    if (interrupted === 'you') return leaveStepToYou(stage, step);
    if (interrupted !== 'idle') return interrupted;
  }
}

// IRCTC covers the page with its loader while a request is out. A person can't
// click anything then, and the script doesn't either: it would send the same
// request twice (the simulator caught a date clicked again while IRCTC was
// still fetching its fare).
function irctcBusy() {
  return isElementVisible(document.querySelector(LOADING_OVERLAY));
}
// Pick the journey date and wait for IRCTC to turn Book Now on (it needs that
// date's fare first): 1.5 s, or longer while IRCTC is still fetching the fare.
// Null if it stays off, or the page is no longer the script's.
async function selectDateForBookNow(rootElement, dateCell, since) {
  await humanClick(dateCell);
  const clickedAt = Date.now();
  const result = await waitForCondition(() => {
    if (isBlocked() || userTookOverTrainList(since)) return 'stop';
    const button = findEnabledBookNow(rootElement);
    if (button) return button;
    return Date.now() - clickedAt > 1500 && !irctcBusy() ? 'off' : null;
  }, Infinity, 50);
  return result === 'stop' || result === 'off' ? null : result;
}
async function clickBookNow(rootElement, since) {
  let button = findEnabledBookNow(rootElement);
  if (!button) {
    // After a failed Book Now IRCTC may switch it off: pick the date again.
    const dateCell = findDateCell(rootElement);
    button = dateCell ? await selectDateForBookNow(rootElement, dateCell, since) : null;
  }
  if (!button) return false;
  await humanClick(button);
  bookNowClickedAt = Date.now();
  markTime('bookNow');
  logStep('bookNow', 'info', 'Book Now clicked.');
  if (autoProcessPopup) await closePopupToProceed();
  return true;
}
// Returns 'done' | 'you' | 'blocked' | 'gave-up' | 'ended' from Book Now, or
// 'not-ready' (Book Now stayed off) / 'no-seats' (nothing to book yet).
let warnedNoConfirmSeats = false;
// Book Now can't turn on for these ("#" = booking not open yet), so clicking
// the date would only add a request.
const NOT_BOOKABLE = /REGRET|NOT AVAILABLE|DEPARTED|CANCELLED|#/i;
async function tryBookNow(rootElement, since) {
  const dateCell = findDateCell(rootElement);
  if (!dateCell) return 'no-seats';
  if (NOT_BOOKABLE.test(dateCell.textContent.replace(cellHeading(dateCell), ''))) return 'no-seats';
  if (!dateCell.querySelector('.AVAILABLE') && confirmberths) {
    if (!warnedNoConfirmSeats) {
      warnedNoConfirmSeats = true;
      logStep('trainList', 'warn', 'Only waitlist or RAC is showing and "Book only if confirm berths" is on: the script keeps checking for available seats.');
    }
    return 'no-seats';
  }
  if (!(await selectDateForBookNow(rootElement, dateCell, since))) return 'not-ready';

  return runStep({
    stage: 'bookNow',
    step: 'Book Now',
    click: () => clickBookNow(rootElement, since),
    isDone: () => !!document.querySelector(PASSENGER_APP_COMPONENT),
    userTookOver: (clickedAt) => userTookOverTrainList(Math.max(clickedAt, since)),
  });
}

// Seat checks on the train list, then Book Now. Returns:
//   'done'     Book Now went through: the passenger page is open
//   'you'      you clicked on the train list, so the page is yours
//   'blocked'  IRCTC's security refused the connection
//   'gave-up'  IRCTC kept failing, so the script stopped asking
//   'ended'    IRCTC ended the session
//   'stopped'  nothing to book: no train or class, or IRCTC refused the journey
// In every case but 'stopped' and 'ended' the run picks up on the passenger page.
async function bookTicket() {
  const since = Date.now();
  await findRootTrain();
  if (trainFoundAtPosition === -1) return 'stopped';

  const rootElement = document.querySelectorAll(TRAIN_COMPONENT)[trainFoundAtPosition];
  mutationCompletionCounter = 0;
  observer.observe(rootElement, { childList: true, subtree: true });
  try {
    const first = await scrollToFoundTrainAndSelectClass(rootElement, since);
    if (first !== 'clicked') return handTrainListOver(first);
    return await checkSeatsUntilBooked(rootElement, since);
  } finally {
    observer.disconnect();
    Logger.info('Train list step took', Date.now() - since, 'ms');
  }
}
function handTrainListOver(reason) {
  if (reason === 'you') {
    logStep('trainList', 'info', 'You took over on the train list: the script stopped checking and will fill passengers when the passenger page opens.');
    setControl('you');
  } else if (reason === 'moved') {
    logStep('trainList', 'info', 'The train list changed on screen, so the script stopped checking; it picks up on the passenger page.');
    setControl('you');
    return 'you';
  }
  // 'blocked' and 'gave-up' were logged and notified where they happened.
  return reason;
}
async function checkSeatsUntilBooked(rootElement, since) {
  const handOver = () => (isBlocked() ? 'blocked'
    : userTookOverTrainList(since) ? 'you'
    : !document.contains(rootElement) ? 'moved'
    : null);
  const waitUntilTime = (time) => waitForCondition(() => handOver() || Date.now() >= time, Infinity, 100);
  let lastCheckAt = Date.now();
  let failedChecks = 0;

  for (;;) {
    // Act on IRCTC's reply as soon as it lands (checked every 100 ms). No reply
    // and no loader means the check failed. Checks sent to IRCTC stay at least
    // the refresh interval apart; failed ones back off further.
    const event = await waitForCondition(() => handOver()
      || (mutationCompletionCounter > 0 ? 'reply' : null)
      || (Date.now() - lastCheckAt > 1000 && !isElementVisible(document.querySelector(LOADING_OVERLAY)) ? 'no-reply' : null),
    Infinity, 100);
    if (event !== 'reply' && event !== 'no-reply') return handTrainListOver(event);
    mutationCompletionCounter = 0;

    let failure = '';
    if (event === 'reply' && hasSeatCells(rootElement)) {
      logStep('trainList', 'info', `IRCTC replied ${((Date.now() - lastCheckAt) / 1000).toFixed(1)} s after the seat check.`);
      logAvailability(rootElement);
      const result = await tryBookNow(rootElement, since);
      if (result !== 'not-ready' && result !== 'no-seats') return result === 'done' ? 'done' : handTrainListOver(result);
      // Book Now stayed off: if IRCTC failed the date's fare, that counts as a
      // failed check. Its message lands a moment after the reply, so wait for it.
      if (result === 'not-ready') await delay(400);
      failure = result === 'not-ready' ? failureSince('Seat check', lastCheckAt) : '';
      if (!failure) {
        failedChecks = 0;
        await waitUntilTime(lastCheckAt + getRefreshDelay());
      }
    } else {
      const shown = findAvailabilityError(rootElement);
      if (shown && !isWorthRetrying(shown) && !/client ip/i.test(shown)) {
        Logger.error('IRCTC rejected the availability request:', shown);
        logStep('trainList', 'error', `Stopped: IRCTC says "${shown}"`);
        endRun('stopped', shown);
        return 'stopped';
      }
      failure = shown || failureSince('Seat check', lastCheckAt) || (event === 'reply' ? 'no seats in the reply' : 'no answer');
    }

    if (failure) {
      if (/client ip/i.test(failure)) markBlocked(`"${failure}"`);
      if (isBlocked()) return handTrainListOver('blocked');
      failedChecks += 1;
      if (failedChecks > RETRY_PAUSES_MS.length) return giveUp('trainList', 'Seat check', failure, failedChecks);
      const pause = RETRY_PAUSES_MS[failedChecks - 1];
      Logger.warn('Seat check failed:', failure);
      logStep('trainList', 'warn', `Seat check failed (${failure}); checking again in ${pause / 1000} s (retry ${failedChecks} of ${RETRY_PAUSES_MS.length}).`);
      await waitUntilTime(Date.now() + pause);
    }

    const ready = await waitForCondition(() => handOver() || (irctcBusy() ? null : 'idle'), Infinity, 100);
    if (ready !== 'idle') return handTrainListOver(ready);
    const target = findRecheckTarget(rootElement);
    if (!target) return giveUp('trainList', 'Seat check', 'neither the class tab nor the class box is on the page', failedChecks + 1);
    await humanClick(target);
    lastCheckAt = Date.now();
  }
}
// Function to check for the presence of the popup and close it if it exists
async function closePopupToProceed() {
  // The dialog element is always in the page; only its visible Yes button
  // means IRCTC is asking. It opens a moment after Book Now is clicked.
  const acceptButton = await waitForCondition(() => {
    const button = document.querySelector(`${DIALOG_FROM} ${DIALOG_ACCEPT}`);
    return isElementVisible(button) ? button : null;
  }, 2000, 100);

  if (acceptButton) {
    await humanClick(acceptButton);
    Logger.info('Popup closed.');
    logStep('bookNow', 'info', 'Station confirmation accepted.');
  } else {
    Logger.info('Popup not found.');
  }
}
async function addNextRow() {
  const prenextSpan = document.querySelector(PASSENGER_NEXT_ROW);

  if (prenextSpan && prenextSpan.textContent.trim() === PASSENGER_NEXT_ROW_TEXT) {
    await humanClick(prenextSpan.closest('a'));
  } else {
    Logger.warn('Span text does not match or element not found.');
  }
}
async function removeFirstRow(){
  // delete the first row
  const firstRow = document.querySelector(PASSENGER_REMOVE_ROW);
  if(firstRow){
    await humanClick(firstRow);
  }
}
function processInput() {
  copyPassengerNames = passengerNames
    .filter((passenger) => passenger.isSelected)
    .map((passenger) => passenger.name);

  if (copyPassengerNames.length === 0) {
    Logger.warn('No selected passenger names found.');
  } else {
    Logger.info('Selected passenger names:', copyPassengerNames);
  }
}

//autocomplete function
async function selectAutocompleteOption(index=0,name = passengerNames) {
  var row = document.querySelectorAll(PASSENGER_COMPONENT)[index];
  // Find the autocomplete input element
  var autocompleteInput = row.querySelector(PASSENGER_NAME_INPUT);
  var ageInput = row.querySelector(PASSENGER_AGE_INPUT);
  name = name.trim().toLowerCase();
  // Wait until the age input field is not empty
  while (ageInput && ageInput.value === '') {
      // Focus on the autocomplete input to trigger the generation of options
    autocompleteInput.focus();

    // Create and dispatch an input event with each character of the name
    var inputEvent = new Event('input', {
        bubbles: true,
        cancelable: true
    });
    // Append the current character of the name to the input value
    autocompleteInput.value = name;
    // Dispatch the input event
    autocompleteInput.dispatchEvent(inputEvent);

    await delay(600);

    // Get all list items within the autocomplete dropdown
    var listItems = document.querySelectorAll(PASSENGER_NAME_LIST);
    // Loop through each list item
    for (const item of listItems) {
        // Get the text content of the list item
        var itemText = item.textContent.trim();
        
        // Check if the text content contains the name substring
        if (textIncludes(itemText,name)) {
            // Select the list item by simulating a click
            await humanClick(item);
            Logger.info("Selected item:", itemText);
            // Exit the loop after selecting the item
            break;
        }
    }
    // Wait for 500 milliseconds before checking again
    await delay(100);
  }
}
async function addMasterPassengerList() {
  // Process the input (if needed)
  processInput();
  // If there's only one passenger name, fill the input data and return
  if (copyPassengerNames.length === 1) {
    await selectAutocompleteOption(0,copyPassengerNames[0]);
  }
  else{
    const firstRow = document.querySelector(PASSENGER_REMOVE_ROW);
    await humanClick(firstRow);
    for (let index = 0; index < copyPassengerNames.length; index++) {
      await addNextRow();
      await delay(200);
      await selectAutocompleteOption(index, copyPassengerNames[index]);
    }
  }
}
async function fillCustomPassengerDetails(passenger, row = null) {
  // If row is not provided, select the last added row
  if (!row) {
    row = document.querySelector(PASSENGER_COMPONENT);
  }

  var nameInput = row.querySelector(PASSENGER_NAME_INPUT);
  var ageInput = row.querySelector(PASSENGER_AGE_INPUT);
  var genderSelect = row.querySelector(PASSENGER_GENDER_INPUT);
  var preferenceSelect = row.querySelector(PASSENGER_BERTH_CHOICE);
  var foodSelect = row.querySelector(PASSENGER_FOOD_CHOICE);
  
  nameInput.value = passenger.name;
  nameInput.dispatchEvent(new Event('input'));
  await delay(100);

  ageInput.value = passenger.age;
  ageInput.dispatchEvent(new Event('input'));
  await delay(100);

  genderSelect.value = passenger.gender;
  genderSelect.dispatchEvent(new Event('change'));
  await delay(100);

  preferenceSelect.value = passenger.preference;
  preferenceSelect.dispatchEvent(new Event('change'));
  await delay(100);

  if(foodSelect && passenger && passenger.foodChoice){
    foodSelect.value = passenger.foodChoice;
    foodSelect.dispatchEvent(new Event('change'));
    await delay(100);
  }
  
}
async function addNextInfantRow() {
  const spans = document.querySelectorAll(PASSENGER_NEXT_ROW);
  let infantSpan = null;
  for (const span of spans) {
    if (span.textContent.trim() === PASSENGER_INFANT_ADD_BTN_TEXT) {
      infantSpan = span;
      break;
    }
  }
  if (infantSpan) {
    const parentA = infantSpan.closest('a');
    if (parentA) {
      await humanClick(parentA);
    }
  } else {
    Logger.warn('Add infant button not found.');
  }
}

async function fillInfantDetails(infant, row) {
  var nameInput = row.querySelector(PASSENGER_INFANT_NAME_INPUT);
  var ageInput = row.querySelector(PASSENGER_INFANT_AGE_SELECT);
  var genderSelect = row.querySelector(PASSENGER_INFANT_GENDER_SELECT);
  
  if (nameInput) {
    nameInput.value = infant.name;
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    await delay(100);
  }

  if (ageInput) {
    ageInput.value = infant.age;
    ageInput.dispatchEvent(new Event('change', { bubbles: true }));
    await delay(100);
  }

  if (genderSelect) {
    genderSelect.value = infant.gender;
    genderSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await delay(100);
  }
}

async function addCustomPassengerList() {
  const normalPassengers = passengerList.filter(p => p.isSelected);
  const infantPassengers = showInfant ? (infantList || []).filter(p => p.isSelected) : [];

  Logger.info(`Starting addCustomPassengerList. Normal count: ${normalPassengers.length}, Infant count: ${infantPassengers.length}, showInfant: ${showInfant}`);

  // If there's only one normal passenger in the list and no infants, fill it directly
  if (normalPassengers.length === 1 && infantPassengers.length === 0) {
    Logger.info('Only 1 normal passenger and 0 infants. Filling default row directly.');
    await fillCustomPassengerDetails(normalPassengers[0]);
  } else {
    // Remove the default row if there's more than one normal passenger or we have infants
    Logger.info('Removing default row because we need to add rows dynamically.');
    await removeFirstRow();
    await delay(50);
    // Iterate over each normal passenger
    for (var i = 0; i < normalPassengers.length; i++) {
      var passenger = normalPassengers[i];
      // Add a new row for each passenger
      await addNextRow();
      await delay(50);
      var rows = document.querySelectorAll(PASSENGER_COMPONENT);
      var currentRow = rows[rows.length - 1];

      Logger.info(`Filling normal passenger ${i + 1}/${normalPassengers.length}: ${passenger.name}`);
      await fillCustomPassengerDetails(passenger, currentRow);

      await delay(100);
    }
  }

  // Iterate over infant passengers
  Logger.info(`Starting infant passenger loop. Count: ${infantPassengers.length}`);
  for (var j = 0; j < infantPassengers.length; j++) {
    var infant = infantPassengers[j];
    Logger.info(`Adding row for infant ${j + 1}/${infantPassengers.length}: ${infant.name}`);
    await addNextInfantRow();
    await delay(50);
    var infantRows = document.querySelectorAll(PASSENGER_INFANT_COMPONENT);
    var currentInfantRow = infantRows[infantRows.length - 1];

    if (currentInfantRow) {
      Logger.info(`Filling infant passenger ${j + 1}: ${infant.name}`);
      await fillInfantDetails(infant, currentInfantRow);
    } else {
      Logger.error(`Could not find infant row component for infant ${j + 1}`);
    }
    await delay(100);
  }
}
async function addMobileNumber() {
  const pMobileNumber = mobileNumber;
  // Validate the mobile number
  if (pMobileNumber && /^\d{10}$/.test(pMobileNumber)) {
    var mobileInput = document.getElementById(PASSENGER_MOBILE_NUMBER);
    mobileInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    mobileInput.value = pMobileNumber;
    mobileInput.dispatchEvent(new Event('input'));
    await delay(50);
    Logger.info('Mobile number set:', pMobileNumber);
  } else {
    Logger.error('Invalid mobile number:', pMobileNumber);
    logStep('passenger', 'warn', 'Mobile number missing or not 10 digits; IRCTC keeps the account number.');
  }
}
function allPassengersWantNoFood() {
  // The IRCTC master list carries no food choice, so leave IRCTC's default.
  if (masterData) return false;

  const selected = passengerList.filter((passenger) => passenger.isSelected);
  return selected.length > 0 && selected.every((passenger) => passenger.foodChoice === 'D');
}
// Ticking "I don't want Food/Beverages" opens an IRCTC confirmation over the
// passenger form. Press OK on that dialog only, then wait for it to close.
async function confirmNoFoodDialog() {
  const dialog = await waitForCondition(() => {
    for (const element of document.querySelectorAll(PASSENGER_NO_FOOD_DIALOG)) {
      if (isElementVisible(element) && textIncludes(element.textContent, 'Food')) return element;
    }
    return null;
  }, NO_FOOD_DIALOG_WAIT_TIME, 100);

  if (!dialog) {
    Logger.info('No confirmation shown for No Food.');
    return;
  }

  const okButton = Array.from(dialog.querySelectorAll('button'))
    .find((button) => button.textContent.trim() === PASSENGER_NO_FOOD_DIALOG_OK_TEXT);

  if (!okButton) {
    Logger.warn('No Food confirmation is open but its OK button was not found.');
    return;
  }

  await humanClick(okButton);
  await waitForElementToDisappear(dialog, NO_FOOD_DIALOG_WAIT_TIME);
  Logger.info('Confirmed the No Food dialog.');
}
async function selectPreferences(){
  // Clicking a checkbox flips it, so only click when its current state differs
  // from the saved preference. IRCTC may render either box already ticked.
  var autoUpgradationInput = document.getElementById(PASSENGER_PREFERENCE_AUTOUPGRADATION);
  if(autoUpgradationInput && autoUpgradationInput.checked !== autoUpgradation){
    autoUpgradationInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await humanClick(autoUpgradationInput);
  }

  var confirmberthsInput = document.getElementById(PASSENGER_PREFERENCE_CONFIRMBERTHS);
  if(confirmberthsInput && confirmberthsInput.checked !== confirmberths)
    await humanClick(confirmberthsInput);

  // Some trains (e.g. Tejas) ask "I don't want Food/Beverages" once for the
  // whole booking instead of a food choice per passenger. IRCTC leaves it
  // unchecked, which adds catering, so tick it when every passenger is No Food.
  var noFoodInput = document.querySelector(PASSENGER_PREFERENCE_NOFOOD);
  var noFood = allPassengersWantNoFood();
  if(noFoodInput && noFoodInput.checked !== noFood){
    await humanClick(noFoodInput);
    if(noFood)
      await confirmNoFoodDialog();
  }

  // Find all input elements of type radio
  var inputs = document.querySelectorAll(PASSENGER_PREFERENCE_TRAVELINSURANCEOPTED);

  if (inputs) {
    // Loop through each input element using for...of loop
    for (let input of inputs) {
      // Get the corresponding label element
      var label = input && input.closest('label');

      // Check if the label element exists and its text content matches the specified text
      if (label && textIncludes(label.textContent, travelInsuranceOpted)) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        // Trigger a click event on the input radio element
        await humanClick(input);
        Logger.info('Clicked on radio button for:', travelInsuranceOpted);
        break; // Exit the loop after clicking the input radio
      }
    }
  }
  Logger.info('Auto Upgradation:', autoUpgradation, 'Confirm Berths:', confirmberths, 'No Food:', noFoodInput ? noFoodInput.checked : 'not offered', 'Travel Insurance Opted:', travelInsuranceOpted);
}
async function selectPaymentType() {
  // Find all input elements of type radio on the passenger page
  var inputs = document.querySelectorAll(PASSENGER_PAYMENT_TYPE);

  if (inputs) {
    // Loop through each input element using for...of loop
    for (let input of inputs) {
      // Get the corresponding label element
      var label = input && input.closest('label');

      // Check if the label element exists and its text content matches the specified text
      if (label && textIncludes(label.textContent, paymentType)) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        // Trigger a click event on the input radio element
        await humanClick(input);
        Logger.info('Clicked on radio button for:', paymentType);
        break; // Exit the loop after clicking the input radio
      }
    }
  }
}
async function addPassengerInputAndContinue() {
  const startTime = new Date(); // Record the start time
  // fill all passenger list
  if(masterData){
    await addMasterPassengerList();
  }
  else{
    await addCustomPassengerList();
  }
  await addMobileNumber();
  
  await selectPreferences();
  // Call the function to select the radio button
  await selectPaymentType();
  // MANDATORY HUMAN PAUSE
  await delay(100);

  Logger.info('Add Passenger Input Page Time taken:', new Date() - startTime, 'ms');

  // IRCTC holds Continue until its minimum time after Book Now (45 s for us so
  // far), then sends it by itself: one click is enough, and more clicks during
  // the hold only show an error. The script clicks again only after IRCTC's
  // reply to Continue failed.
  return runStep({
    stage: 'passenger',
    step: 'Continue',
    click: clickPassengerContinue,
    isDone: () => !!document.querySelector(REVIEW_COMPONENT),
    userTookOver: (since) => userClickedSince(since, PASSENGER_SUBMIT_BUTTON),
  });
}
async function clickPassengerContinue(tries) {
  const continueButton = document.querySelector(PASSENGER_SUBMIT_BUTTON);
  if (!continueButton) {
    Logger.info('Continue button not found.');
    logStep('passenger', 'error', 'Continue button not found on the passenger page.');
    return 'explained';
  }
  continueButton.focus();
  await humanClick(continueButton);
  markTime('passengerContinue');
  logStep('passenger', 'info', tries === 1
    ? 'Continue clicked. IRCTC holds it until its minimum time after Book Now.'
    : 'Continue clicked again.');
  return true;
}

async function clickReviewContinue() {
  const continueButton = document.querySelector(REVIEW_SUBMIT_BUTTON);

  if (!continueButton) {
    Logger.warn('Continue button not found on the review page.');
    logStep('review', 'error', 'Continue button not found on the review page.');
    return 'explained';
  }

  // On trains with Aadhaar OTP, IRCTC keeps Continue disabled until the OTP is
  // entered. Clicking it would only waste a request; leave it to the user.
  if (continueButton.disabled || continueButton.classList.contains(BUTTON_DISABLE_CLASS)) {
    Logger.warn('Review page is waiting for the Aadhaar OTP: generate it, enter it, then press Continue.');
    logStep('review', 'warn', 'Waiting for Aadhaar OTP: generate it, enter it, then press Continue.');
    continueButton.scrollIntoView({ block: 'center' });
    return 'explained';
  }

  await humanClick(continueButton);
  markTime('reviewContinue');
  logStep('review', 'info', 'Continue clicked.');
  return true;
}

// IRCTC hasn't shown a review captcha for months: let the page settle for half a
// second, then click Continue. (Waiting 3 s for a captcha cost 3 s on 23 Nov.)
// On Aadhaar OTP trains Continue stays disabled and clickReviewContinue leaves
// it to the user.
async function continueFromReview() {
  await delay(500);
  return runStep({
    stage: 'review',
    step: 'Review Continue',
    click: clickReviewContinue,
    isDone: () => !!document.querySelector(PAYMENT_COMPONENT),
    userTookOver: (since) => userClickedSince(since, REVIEW_SUBMIT_BUTTON),
  });
}
async function selectPaymentMethod() {
  // The tiles mount a moment after app-payment-options itself, so querying
  // straight away used to run against an empty list and select nothing (#94).
  await waitForElementToAppear(PAYMENT_METHOD, PAYMENT_OPTIONS_WAIT_TIME);

  // Find all elements with the class "bank-type" and "ng-star-inserted"
  var elements = document.querySelectorAll(PAYMENT_METHOD);

  // Check if elements exist
  if (elements.length > 0) {
    // Loop through each element
    for (var i = 0; i < elements.length; i++) {
      var element = elements[i];
      // Check if the element's text content matches "BHIM/ UPI/ USSD"
      if (textIncludes(element.textContent, paymentMethod)) {
        // Click on the element
        await humanClick(element);
        Logger.info('Clicked on :', paymentMethod);
        logStep('payment', 'info', `Payment method selected: ${paymentMethod}.`);
        return; // Exit the loop after clicking the element
      }
    }
  } else {
    Logger.info('No elements found with the specified classes.');
  }
  logStep('payment', 'warn', `Payment method "${paymentMethod}" not found on the payment page.`);
}
async function selectPaymentProvider() {
  // The provider list only renders after a payment method has been picked.
  await waitForElementToAppear(PAYMENT_PROVIDER, PAYMENT_OPTIONS_WAIT_TIME);

  // Find all elements with the class "bank-text"
  var elements = document.querySelectorAll(PAYMENT_PROVIDER);

  // Check if elements exist
  if (elements.length > 0) {
    // Loop through each element
    for (var i = 0; i < elements.length; i++) {
      var element = elements[i];
      // Check if the element's text content contains "PAYTM"
      if (textIncludes(element.textContent, paymentProvider)) {
        // Simulate a click on the element
        await humanClick(element);
        Logger.info('Selected text:', element.textContent);
        logStep('payment', 'info', `Payment provider selected: ${paymentProvider}.`);
        return; // Exit the loop after selecting the text
      }
    }
  }
  Logger.info("No text found containing",paymentProvider);
  logStep('payment', 'warn', `Payment provider "${paymentProvider}" not found on the payment page.`);
}
async function clickPayButton() {
  // Find the button with the class "btn-primary" and "ng-star-inserted"
  var button = document.querySelector(PAY_BUTTON);

  // Check if the button exists and its text content contains "Pay"
  if (button && textIncludes(button.textContent, PAY_BUTTON_TEXT)) {
    // The page leaves for the payment gateway, so save the history first.
    markTime('payClicked');
    logStep('payment', 'info', 'Pay & Book clicked.');
    await flushRun();
    // Simulate a click on the button
    await humanClick(button);
    Logger.info('Clicked on button:', button.textContent);
  } else {
    Logger.info("No button found containing 'Pay'.");
    logStep('payment', 'warn', 'Pay & Book button not found.');
  }
}

// Function to click the confirm button in the eWallet component
async function clickEwalletConfirmButton() {
  const ewalletComponent = document.querySelector(EWALLET_COMPONENT);
  if (ewalletComponent) {
    const buttons = ewalletComponent.querySelectorAll(EWALLET_BUTTON_LIST); // Select all buttons
    let confirmButton = null;
    for (const button of buttons) {
      if (textIncludes(button.textContent,EWALLET_CONFIRM_BUTTON_TEXT)) {
        confirmButton = button;
        break;
      }
    }
    if (confirmButton) {
      await humanClick(confirmButton);
      Logger.info('Clicked on eWallet confirm button.');
      logStep('payment', 'info', 'eWallet CONFIRM clicked.');
    } else {
      Logger.info('eWallet confirm button not found.');
      logStep('payment', 'warn', 'eWallet CONFIRM button not found: confirm the payment yourself.');
    }
  } else {
    Logger.info('eWallet component not found.');
    logStep('payment', 'warn', 'eWallet page not found: confirm the payment yourself.');
  }
}
// After Pay & Book with IRCTC eWallet, IRCTC asks to confirm the debit. Wait for
// that page (or a result, if IRCTC skips it), but not forever.
async function confirmEwalletPayment() {
  const shown = await waitForCondition(() => (document.querySelector(EWALLET_COMPONENT) ? 'ewallet' : shownBookingResult(false)), 60000, 100);
  if (shown === 'ewallet') await clickEwalletConfirmButton();
  else if (!shown) logStep('payment', 'warn', "IRCTC's eWallet confirmation didn't open within 60 s: confirm the payment yourself if IRCTC asks.");
}

// IRCTC opens bookings by its server clock. In tests the device clock (NTP)
// matched IRCTC's servers within 0.1 s, while the header clock ran ~7 s fast:
// it is the device clock plus an offset the page estimates once after loading.
function getIstTimeString() {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(11, 19);
}
function logPageClockOffset() {
  const timeMatch = document.querySelector(CURRENT_TIME)?.textContent.match(/\[(\d+:\d+:\d+)\]/);
  if (!timeMatch) return;

  const toSeconds = (time) => time.split(':').reduce((total, part) => total * 60 + Number(part), 0);
  Logger.info('IRCTC page clock minus device clock (s):', toSeconds(timeMatch[1]) - toSeconds(getIstTimeString()));
}
// Booking windows open on a whole minute (08:00, 10:00, 11:00). Settings saved
// by older versions held a time a few seconds earlier, e.g. 09:59:53, so round
// up to the minute.
function getOpeningTimeMs() {
  const istDate = new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
  const opening = Date.parse(`${istDate}T${targetTime}+05:30`);
  return Math.ceil(opening / 60000) * 60000;
}
// The search carries no availability and is not tied to the opening, so it runs
// ahead of the rush. Only the class click below waits for the opening second:
// any earlier, IRCTC just answers "not yet started".
// Returns what `shouldStop` reported if it ended the wait (you took over, or a
// block), else null.
async function waitForOpening(shouldStop = () => null) {
  if (!shouldUseTimedSearch()) return null;

  const openAt = getOpeningTimeMs() + OPENING_CLICK_DELAY_MS;
  const wait = openAt - Date.now();
  if (wait <= 0) return null;

  Logger.info('Waiting', (wait / 1000).toFixed(1), 's for booking to open before checking availability.');
  logStep('trainList', 'info', `Waiting ${(wait / 1000).toFixed(1)} s on the train list for booking to open.`);
  // Watch for a takeover while waiting, then land on the exact moment.
  const stop = await waitForCondition(() => shouldStop() || (Date.now() >= openAt - 100 ? 'open' : null), Infinity, 100);
  if (stop !== 'open') return stop;
  await delay(Math.max(0, openAt - Date.now()));
  return shouldStop();
}
function getRefreshDelay() {
  const sinceOpening = Date.now() - getOpeningTimeMs();
  const justOpened = shouldUseTimedSearch() && sinceOpening >= 0 && sinceOpening < FAST_REFRESH_WINDOW_MS;
  return justOpened ? Math.min(FAST_REFRESH_MS, refreshTime) : refreshTime;
}
function waitForTargetTime() {
  const searchButton = document.querySelector(JOURNEY_SEARCH_BUTTON);

  if (!searchButton) {
    return;
  }

  if (!shouldUseTimedSearch()) {
    humanClick(searchButton);
    markTime('searchClicked');
    logStep('search', 'info', 'Search clicked.');
    return;
  }

  logPageClockOffset();

  const searchAt = getOpeningTimeMs() - searchSecondsBefore * 1000;
  const intervalId = setInterval(() => {
    if (Date.now() >= searchAt) {
      clearInterval(intervalId);
      Logger.info('Search time reached (device clock, IST):', getIstTimeString());
      humanClick(searchButton);
      markTime('searchClicked');
      logStep('search', 'info', `Search clicked ${((getOpeningTimeMs() - Date.now()) / 1000).toFixed(1)} s before booking opens.`);
    }
  }, 100);
}
async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(STORAGE_KEY, function (result) {
      if (chrome.runtime.lastError) {
        Logger.error("Error retrieving settings:", chrome.runtime.lastError);
        resolve(); // Resolve anyway to not hang
        return;
      }

      const items = result[STORAGE_KEY] || defaultSettings;
      // Debug logs get pasted into bug reports; keep the password out of them.
      Logger.info('Settings loaded:', { ...items, password: items.password ? '********' : '' });
      // Now 'items' will contain all the settings, either retrieved from storage or the defaults
      username = items.username;
      password = items.password;
      targetTime = items.targetTime;
      searchSecondsBefore = Number(items.searchSecondsBefore ?? 30);
      passengerList = items.passengerList;
      infantList = items.infantList || [];
      showInfant = items.showInfant || false;
      masterData = items.masterData;
      passengerNames = items.passengerNames;
      trainNumber = items.trainNumber;
      from = items.from;
      to = items.to;
      quotaType = items.quotaType;
      isOpeningDayBooking = items.isOpeningDayBooking;
      accommodationClass = items.accommodationClass;
      // Stored as YYYY-MM-DD; IRCTC wants DD/MM/YYYY. Reorder the parts rather
      // than going through Date, which reads the string as UTC midnight and
      // lands on the previous day in timezones behind UTC.
      dateString = (items.dateString || '').split('-').reverse().join('/');
      refreshTime = items.refreshTime;
      autoPay = items.autoPay;
      paymentType = items.paymentType;
      paymentMethod = items.paymentMethod;
      paymentProvider = items.paymentProvider;
      autoProcessPopup = items.autoProcessPopup;
      mobileNumber = items.mobileNumber;
      autoUpgradation = items.autoUpgradation;
      confirmberths = items.confirmberths;
      travelInsuranceOpted = items.travelInsuranceOpted;
      autoSolveCaptcha = items.autoSolveCaptcha;
      autoSubmitCaptcha = items.autoSubmitCaptcha;
      preferredLanguage = items.preferredLanguage;
      resolve();
    });
  });
}
function getAutomationStatus() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(STORAGE_KEY, function (result) {
      if (chrome.runtime.lastError) {
        Logger.error("Error retrieving automation status:", chrome.runtime.lastError);
        resolve(defaultSettings.automationStatus); // Resolve with default if error
        return;
      }

      const settings = result[STORAGE_KEY] || {}; // Use empty object if not found
      const automationStatus = settings.automationStatus !== undefined ? settings.automationStatus : defaultSettings.automationStatus; // Use default if not found
      resolve(automationStatus);
    });
  });
}
async function dismissLanguagePopup() {
    // Wait up to 2.5 seconds for the language dialog to appear (it sometimes takes a moment to render)
    const dialogAppeared = await waitForElementToAppear(DIALOG_COMPONENT, 2500);
    if (!dialogAppeared) return;

    const dialogs = document.querySelectorAll(DIALOG_COMPONENT);
    for (let dialog of dialogs) {
        const buttons = Array.from(dialog.querySelectorAll(LANGUAGE_BUTTON));
        const targetButton = buttons.find(btn => btn.innerText.trim() === preferredLanguage);
        if (targetButton) {
            Logger.info("Dismissing language popup with: " + preferredLanguage);
            await humanClick(targetButton);
            await waitForElementToDisappear(dialog, 500); // Wait for it to be removed from DOM
            return;
        }
    }
}

// What this run was set up to do, for the booking history. No login, passenger
// or contact details.
function getRunPlan() {
  const passengers = (masterData ? passengerNames : passengerList) || [];
  return {
    trainNumber,
    from,
    to,
    journeyDate: dateString,
    quota: quotaType,
    accommodationClass,
    openingAt: shouldUseTimedSearch() ? getOpeningTimeMs() : null,
    searchSecondsBefore,
    refreshTime,
    passengers: passengers.filter((passenger) => passenger && passenger.isSelected).length,
    infants: showInfant ? (infantList || []).filter((infant) => infant.isSelected).length : 0,
    masterData,
    paymentMethod,
    paymentProvider,
    autoPay,
  };
}

// Every message IRCTC pops up during a run goes into the booking history, so a
// stalled run shows why. Also records when IRCTC ends the session.
function watchIrctcMessages() {
  const lastSeen = new Map();
  const shownText = new WeakMap();
  let sessionEnded = false;
  let pending = false;

  const check = () => {
    pending = false;
    for (const toast of document.querySelectorAll(IRCTC_TOAST)) {
      const text = toast.textContent.trim().replace(/\s+/g, ' ');
      if (!text || !isElementVisible(toast)) continue;
      // Every new message counts for the run's decisions (a failed step, a
      // block); the log skips repeats of the same text within 10 s.
      if (shownText.get(toast) !== text) {
        shownText.set(toast, text);
        recordMessage(text);
      }
      if (Date.now() - (lastSeen.get(text) || 0) < 10000) continue;
      lastSeen.set(text, Date.now());
      const level = /error/.test(toast.className) ? 'error' : /warn/.test(toast.className) ? 'warn' : 'info';
      logStep(currentStage(), level, `IRCTC: ${text}`);
    }
    if (!sessionEnded && location.pathname.endsWith('/error')) {
      sessionEnded = true;
      logStep(currentStage(), 'error', 'IRCTC showed "Sorry!!! Please Try again!!" and ended the session.');
      endRun('failed', 'IRCTC ended the session ("Sorry!!! Please Try again!!").');
    }
  };

  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    setTimeout(check, 200);
  }).observe(document.body, { childList: true, subtree: true });
}

// After payment the gateway sends the user back to IRCTC's booking-confirm page.
// That is a fresh page load, so pick the run up again and record how it ended.
// The booking result IRCTC shows: 'booked', 'failed', or 'bank' (back on the
// payment options after a gateway, i.e. the bank declined), else null. Before
// paying, the payment options page is just the payment page, so 'bank' only
// counts when coming back from a gateway.
function shownBookingResult(afterGateway) {
  if (document.querySelector(BOOKING_CONFIRMATION)) return 'booked';
  if (document.querySelector(BOOKING_FAILED)) return 'failed';
  if (afterGateway && location.pathname.includes('bkgPaymentOptions')) return 'bank';
  return null;
}
async function recordBookingResult() {
  if (!(await resumeLatestRun(60 * 60 * 1000))) return;
  markTime('confirmation');
  logStep('confirmation', 'info', 'Back on IRCTC after payment.');
  const shown = await waitForCondition(() => shownBookingResult(true), 3 * 60 * 1000, 500);
  await recordShownResult(shown);
}
// IRCTC eWallet pays inside IRCTC's own page: no gateway and no page load, so
// recordBookingResult never ran (4 Dec: booked, but the run stopped at "Pay &
// Book clicked"). Watch this page for the result instead. After a gateway
// payment the page leaves for the bank and this simply ends with it.
async function waitForResultInPage() {
  const shown = await waitForCondition(() => (location.pathname.endsWith('/error') ? 'ended' : shownBookingResult(false)), 15 * 60 * 1000, 500);
  if (shown === 'ended') return; // the message watcher ends the run
  if (!shown) {
    logStep('payment', 'warn', 'No booking result appeared on this page within 15 minutes.');
    return;
  }
  markTime('confirmation');
  logStep('confirmation', 'info', 'Booking result shown.');
  await recordShownResult(shown);
}
async function recordShownResult(shown) {
  if (shown === 'booked') {
    await delay(1000); // let the passenger table render
    // innerText keeps the line breaks between fields; textContent glued
    // "TQWL/15" to the next label ("Current Status") and recorded "TQWL/15C".
    const text = document.querySelector(BOOKING_CONFIRMATION).innerText;
    const statuses = [...new Set(text.match(/\b(?:CNF|RAC|[A-Z]{0,4}WL)(?:\/[A-Z0-9]+)*/g) || [])];
    const pnr = (text.match(/PNR[^0-9]{0,20}(\d{10})/) || [])[1] || '';
    setResult({ pnr, statuses });
    logStep('confirmation', 'info', `Ticket booked: ${statuses.join(', ') || 'status not shown'}.`);
    const outcome = !statuses.length ? 'booked'
      : statuses.some((status) => /WL/.test(status)) ? 'waitlisted'
      : statuses.some((status) => /^RAC/.test(status)) ? 'rac'
      : 'confirmed';
    await endRun(outcome);
  } else if (shown === 'failed') {
    const message = document.querySelector(BOOKING_FAILED).textContent.trim().replace(/\s+/g, ' ');
    logStep('confirmation', 'error', `IRCTC: ${message}`);
    await endRun('failed-after-payment', message);
  } else if (shown === 'bank') {
    logStep('confirmation', 'error', 'Payment failed at the bank; IRCTC went back to payment options.');
    await endRun('payment-failed', 'Payment failed at the bank.');
  } else {
    logStep('confirmation', 'warn', 'No booking result shown within 3 minutes.');
    await endRun('unknown', 'No booking result shown.');
  }
}
// Wait for the next page. If the script had handed the run to you (you took
// over, a block, or IRCTC kept failing), it takes it back from here.
async function pickUpAt(selector, stage, label, handedOver) {
  if (handedOver) logStep(currentStage(), 'info', `Waiting for the ${label.toLowerCase()}; the script picks up there.`);
  await waitForElementToAppear(selector);
  if (handedOver) logStep(stage, 'info', `${label} opened: the script picks up from here.`);
  if (!isBlocked()) setControl('running');
}
async function executeFunctions() {
  Logger.info("User script running!");

  try {
    const currentAutomationStatus = await getAutomationStatus();
    Logger.info('Automation status:', currentAutomationStatus);
    if (!currentAutomationStatus) return;

    // Load any user-customized DOM selectors before automation begins
    await loadSelectorOverrides();

    // read the passenger information for ticket booking
    await getSettings();

    // Back from the payment gateway: record how the booking ended. Nothing to automate.
    if (location.pathname.startsWith('/nget/booking-confirm')) {
      await recordBookingResult();
      return;
    }

    await startRun(getRunPlan());
    watchIrctcMessages();
    watchIrctcResponses();
    watchUserClicks();

    // wait for home page to load
    await waitForElementToAppear(APP_HEADER);

    // Dismiss any initial popups (like language selection)
    await dismissLanguagePopup();

    // login page < Page 0 > (a prompt will appear to fill captcha)
    await login();
    await waitForAppLoginToDisappear();
    markTime('loggedIn');
    logStep('login', 'info', 'Logged in.');
    await callSearchTrainComponent();
    logStep('search', 'info', 'Search form filled.');
    waitForTargetTime();
    
    // wait for train list page to load
    await waitForElementToAppear(TRAIN_LIST_COMPONENT);
    markTime('trainList');
    logStep('trainList', 'info', 'Train list loaded.');

    // select train and accommodation class < Page 1 >
    const trainList = await bookTicket();
    if (trainList === 'stopped' || trainList === 'ended') return;

    // Passenger Input and Payment Type < Page 2 >. Also where the script picks
    // up again if you took over the train list, IRCTC blocked the connection or
    // kept failing.
    await pickUpAt(PASSENGER_APP_COMPONENT, 'passenger', 'Passenger page', trainList !== 'done');
    markTime('passengerPage');
    logStep('passenger', 'info', 'Passenger page loaded.');
    const passenger = await addPassengerInputAndContinue();
    if (passenger === 'ended') return;

    // Wait for the ticket review page
    await pickUpAt(REVIEW_COMPONENT, 'review', 'Review page', passenger !== 'done');
    markTime('reviewPage');
    logStep('review', 'info', bookNowClickedAt
      ? `Review page loaded ${((Date.now() - bookNowClickedAt) / 1000).toFixed(1)} s after Book Now.`
      : 'Review page loaded.');

    // Review journey <Page 3>
    const review = await continueFromReview();
    if (review === 'ended') return;

    // Wait for the app-payment-options element to appear on the page after the transition
    await pickUpAt(PAYMENT_COMPONENT, 'payment', 'Payment page', review !== 'done');
    markTime('paymentPage');
    logStep('payment', 'info', 'Payment page loaded.');
    setResult({ outcome: 'reached-payment' });
    await flushRun();

    // Payment Selection <Page 4>
    await selectPaymentMethod();
    await selectPaymentProvider();

    if (autoPay && isBlocked()) {
      logStep('payment', 'warn', 'IRCTC is still blocking this connection, so the script leaves Pay & Book to you.');
    } else if (autoPay) {
      await clickPayButton();

      // Payment Confirmation for Ewallet <Page 5>
      if (paymentMethod === EWALLET_IRCTC_DEFAULT) await confirmEwalletPayment();
    }

    // Booking result < Page 6 >: shown in this page after eWallet (or if you
    // pay yourself with it); a gateway payment leaves the page and the result is
    // read when IRCTC loads booking-confirm again.
    await waitForResultInPage();
  } catch (error) {
    Logger.error("An error occurred during execution:", error);
    logStep(currentStage(), 'error', `Script error: ${error && error.message ? error.message : error}`);
    endRun('failed', error && error.message ? error.message : String(error));
  }
}

executeFunctions();
