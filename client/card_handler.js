const connection = new WebSocket('ws://26.27.129.35:4771');

const inpedia = document.getElementById('inpedia');

let cardStats = {};
let sigilDesc = {};

class Card{
    constructor(cardId){
        this.cardId = cardId;
        this.attack = cardStats[cardId].attack;
        this.defence = cardStats[cardId].defence;
        this.sigils = cardStats[cardId].sigils;
        this.cost = cardStats[cardId].cost;
        this.name = cardStats[cardId].name;
        this.terrain = cardStats[cardId].terrain;
        this.hidden = cardStats[cardId].hidden;
    }
    count = 1;
}

function init() {};
function myConnHandler(data) {
    if (data.type == 'failed_connection'){
        connection.close();
        alert("Server is full!");
        window.location.href = "http://" + localStorage.getItem("inscryptionUrl") + "/client/deck.html";
    } else if (data.type == "request_response"){
        if (data.request == "card_data"){
            cardStats = data.data
            console.log(cardStats);
            loadSigilData();
        } else if (data.request == "sigil_data"){
            sigilDesc = data.data;
            console.log(sigilDesc);
            init()
        }
    }
}
function localConnHandler(data) {};

async function loadCardData() {
    connection.send(JSON.stringify({
        type: "request",
        request: "card_data"
    }));
}

async function loadSigilData() {
    connection.send(JSON.stringify({
        type: "request",
        request: "sigil_data"
    }));
}

function createCard(cardId, count=0, previev=false){
    let card = document.createElement('div');
    card.classList.add('card')
    let cardImg = document.createElement('img');
    cardImg.draggable = false;
    cardImg.src = 'assets/cards/' + cardId + '.png';
    card.appendChild(cardImg);
    card.dataset.cardId = cardId;
    let spanA = document.createElement('span');
    let spanD = document.createElement('span');
    let spanName = document.createElement('span');
    spanA.textContent = cardStats[cardId].attack;
    spanD.textContent = cardStats[cardId].defence;
    spanName.textContent = cardStats[cardId].name;
    spanA.classList.add('attack');
    spanD.classList.add('defence');
    spanName.classList.add('cardName');
    card.appendChild(spanA);
    card.appendChild(spanD);
    card.appendChild(spanName);
    if (count > 1) {
        let spanC = document.createElement('span');
        spanC.classList.add('count');
        spanC.textContent = count + 'x';
        card.appendChild(spanC);
    }
    if (!previev){
        card.addEventListener('mouseover', inpediaHandler);
        card.addEventListener('mouseout', inpediaHandler);
    }
    return card;
}

function createCardArgs(cardId, attack, defence, count=0, previev=false){
    let card = document.createElement('div');
    card.classList.add('card')
    let cardImg = document.createElement('img');
    cardImg.draggable = false;
    cardImg.src = 'assets/cards/' + cardId + '.png';
    card.appendChild(cardImg);
    card.dataset.cardId = cardId;
    let spanA = document.createElement('span');
    let spanD = document.createElement('span');
    let spanName = document.createElement('span');
    spanA.textContent = attack;
    spanD.textContent = defence;
    spanName.textContent = cardStats[cardId].name;
    spanA.classList.add('attack');
    spanD.classList.add('defence');
    spanName.classList.add('cardName');
    card.appendChild(spanA);
    card.appendChild(spanD);
    card.appendChild(spanName);
    if (count > 1) {
        let spanC = document.createElement('span');
        spanC.classList.add('count');
        spanC.textContent = count + 'x';
        card.appendChild(spanC);
    }
    if (!previev){
        card.addEventListener('mouseover', inpediaHandler);
        card.addEventListener('mouseout', inpediaHandler);
    }
    return card;
}

function createCardReverse(type){
    let card = document.createElement('div');
    card.classList.add('cardRev')
    let cardImg = document.createElement('img');
    cardImg.draggable = false;
    cardImg.src = 'assets/cards/' + type + '.png';
    card.appendChild(cardImg);
    return card;
}

function playsound(path){
    let sfx = new Audio("assets/audio/sfx/" + path + '.wav');
    sfx.play();
}

function playmusic(path){
    let music = new Audio("assets/audio/music/" + path + ".wav");
    music.play();
}

connection.addEventListener('open', () => {
    loadCardData()
})

function inpediaHandler(){
    inpedia.innerHTML = '<div class="inpediaInfo"><div>';
    let inpediaInfo = document.querySelector('.inpediaInfo');
    let stats = cardStats[event.currentTarget.dataset.cardId];
    let cardName = document.createElement('p');
    let cardPrev = createCard(stats.cardId);
    inpedia.appendChild(cardPrev);
    cardName.textContent = stats.name;
    inpediaInfo.appendChild(cardName);
    stats.sigils.forEach(el => {
        let sigilCont = document.createElement('div');
        sigilCont.classList.add('sigilCont');
        let sigilDescription = document.createElement('p');
        let sigilIcon = document.createElement('img');
        sigilDescription.textContent = sigilDesc[el].name + ": "+ sigilDesc[el].desc;
        sigilIcon.src = "assets/icons/" + sigilDesc[el].sigilId + '.png';
        sigilCont.appendChild(sigilIcon);
        sigilCont.appendChild(sigilDescription);
        inpediaInfo.appendChild(sigilCont);
    })
    if (stats.sigils.length == 0){
        let sigilCont = document.createElement('div');
        sigilCont.classList.add('sigilCont');
        let sigilP = document.createElement('p');
        sigilP.textContent = "this card bears no sigils";
        sigilCont.appendChild(sigilP);
        inpediaInfo.appendChild(sigilCont);
    }
}

connection.addEventListener('message', (message) => {
    let data = JSON.parse(message.data);
    myConnHandler(data);
    localConnHandler(data);
})