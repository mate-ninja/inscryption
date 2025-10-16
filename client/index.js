let nameSlector = document.getElementById('nameInput');
let sideDeck = document.getElementById('sideDeckPreview');
let sideSelect = document.getElementById('sideDeckSel');
let deckSpace = document.getElementById('cardChoices');
let deckDisplay = document.getElementById('deckDisplay');
let sendDataButton = document.getElementById('sendButton');
let hostChooseButton = document.getElementById('backButton');

let playerDeck = [];

function init() {
    document.getElementById('blocker').remove();
    refreshSideDeck();
    arrangeCards()
    if (localStorage.getItem("inscryptionUrl").trim() == ""){
        window.location.href = ""
    }
}

function refreshSideDeck() {
    sideDeck.innerHTML = '';
    if (sideSelect.value == 'sq'){
       sideDeck.appendChild(createCard('squirrel', 10));
    }
}

function preventName() {
    if (!/^[a-zA-Z0-9_-]+$/.test(nameSlector.value) || nameSlector.value.length > 15) {
        nameSlector.value = nameSlector.value.substring(0, nameSlector.value.length - 1);
    }
}

function checkForCard(cardId){
    let flag = false;
    playerDeck.forEach(el => {
        if (el.cardId == cardId){
            el.count++;
            flag = true;
        }
    })
    if (flag) return;
    playerDeck.push(new Card(cardId))
}

function removeCardFromDeck(cardId){
    for(let i = 0; i < playerDeck.length; i++){
        if (playerDeck[i].cardId == cardId){
            if (playerDeck[i].count == 1){
                playerDeck.splice(i, 1);
            } else {
                playerDeck[i].count--;
            }
        }
    }
}

nameSlector.addEventListener('input', preventName);

function arrangeCards(){
    let cards = Object.entries(cardStats);
    cards.forEach(el => {
        if (el[1].hidden) return;
        let card = createCard(el[0]);
        card.addEventListener('click', addCardToDeck);
        deckSpace.appendChild(card);
    })
}

function formatDeck() {
    let formatedDeck = [];
    playerDeck.forEach(el => {
        for (let i = 0; i < el.count; i++){
            formatedDeck.push(new Card(el.cardId));
        }
    })
    return formatedDeck;
}

function updateDeck(){
    deckDisplay.innerHTML = '';
    playerDeck.forEach(el => {
        let card = createCard(el.cardId, el.count, true);
        card.addEventListener('click', () => {
            removeCardFromDeck(el.cardId);
            updateDeck();
        })
        deckDisplay.appendChild(card);
    })
}

function getDeckSize(){
    let size = 0;
    playerDeck.forEach(el => {
        size += el.count;
    })
    return size;
}

function addCardToDeck(){
    if (getDeckSize() >= 30){
        alert("You can't have more than 30 cards in your deck!\nRemove something");
        return;
    }
    let cardId = event.currentTarget.dataset.cardId;
    checkForCard(cardId);
    updateDeck();
}

sendDataButton.addEventListener('click', () => {
    if (nameSlector.value.trim() == "") {
        alert("Choose a name");
        return;
    } else if (getDeckSize() < 10){
        alert("Your deck should have at least 10 cards");
        return;
    } else {
        connection.send(JSON.stringify({
            type: "data_transfer",
            deck: formatDeck(playerDeck),
            sideDeck: sideSelect.value,
            username: nameSlector.value.trim()
        }))
        localStorage.setItem('inscryptionUsername', nameSlector.value.trim());
        window.location.href = "http://" + localStorage.getItem("inscryptionUrl") + "/client/game.html";
    }
})

hostChooseButton.addEventListener('click', () => {
    window.location.href = "http://" + localStorage.getItem("inscryptionUrl") + "/client";
})