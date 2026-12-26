window.VOCABULARY_TOPICS = Object.freeze([
  { key: "personal_identity_and_everyday_life", label: "Personal Identity and Everyday Life" },
  { key: "family_and_relationships", label: "Family and Relationships" },
  { key: "home_and_local_community", label: "Home and Local Community" },
  { key: "education_and_learning", label: "Education and Learning" },
  { key: "work_and_career", label: "Work and Career" },
  {
    key: "food_cooking_and_eating_out",
    label: "Food, Cooking and Eating Out",
    description: "Focus on everyday conversations at markets, in the kitchen and at restaurants. Include phrases for choosing ingredients, following a recipe and asking about a dish before ordering.",
  },
  { key: "shopping_and_consumer_choices", label: "Shopping and Consumer Choices" },
  { key: "travel_and_transport", label: "Travel and Transport" },
  { key: "health_and_well_being", label: "Health and Well-being" },
  { key: "free_time_hobbies_and_sport", label: "Free Time, Hobbies and Sport" },
  { key: "culture_arts_and_traditions", label: "Culture, Arts and Traditions" },
  { key: "media_and_communication", label: "Media and Communication" },
  { key: "technology_and_digital_life", label: "Technology and Digital Life" },
  { key: "nature_environment_and_climate", label: "Nature, Environment and Climate" },
  { key: "society_and_public_services", label: "Society and Public Services" },
  { key: "money_and_personal_finance", label: "Money and Personal Finance" },
  { key: "science_and_innovation", label: "Science and Innovation" },
  { key: "current_affairs_and_global_issues", label: "Current Affairs and Global Issues" },
]);

// Keep created and edited topics available in the same mockup tab.
function getMockupTopics() {
  try {
    return JSON.parse(sessionStorage.getItem("mockup-topics") || "[]");
  } catch {
    return [];
  }
}

function saveMockupTopics(topics) {
  try {
    sessionStorage.setItem("mockup-topics", JSON.stringify(topics));
  } catch {
    // When storage is disabled the preview still works until the page closes.
  }
}
