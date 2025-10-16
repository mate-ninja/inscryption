const WebSocket = require('ws');
const fs = require('fs');

let cardStats = {};
let sigilDesc = {};

function getData(){
    let card_data = fs.readFileSync("assets/data/card_data.json", "utf8");
    card_data = JSON.parse(card_data);
    let sigil_data = fs.readFileSync("assets/data/sigil_data.json", "utf8");
    sigil_data = JSON.parse(sigil_data);
    formatCardData(card_data);
    sigil_data.forEach(el => {
        sigilDesc[el.sigilId] = {
            sigilId: el.sigilId,
            name: el.name,
            desc: el.description
        }
    });
}

getData()

function formatCardData(toFormat){
    toFormat.forEach(el => {
        el.cardStats.forEach(card => {
            cardStats[card.cardId] = {
                attack: card.attack,
                defence: card.defence,
                sigils: card.sigils,
                name: card.name,
                cardId: card.cardId,
                cost: card.cost,
                hidden: card.hidden,
                terrain: card.terrain,
                type: el.type
           }
        })
    });
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

let dataHolder = [];
let messageHistory = "";

// player 1 pov
// 4 5 6 7
// 0 1 2 3

//player 2 pov
// 0 1 2 3
// 4 5 6 7

class Slot{
    constructor (slotId){
        this.slotId = slotId;
    };
    owner = null;
    card = null;
}

class Game{
    turn = 1;
    board = [
        new Slot(0),
        new Slot(1),
        new Slot(2),
        new Slot(3),
        new Slot(4),
        new Slot(5),
        new Slot(6),
        new Slot(7)
    ];
    currentPlayer = 1;
    inProgress = false;
    hasDrawn = false;
    hp = 0;
}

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

class Player {
    constructor(id){
        this.id = id;
    }
    status = "free";
    deck = [];
    sideDeck = [];
    username = "anon";
    hand = [];
    resources = {
        mox: [false, false, false],
        bones: 0,
        energy: 1,
        blood: 0
    }
    socket = null;
}

let PLAYERS = [
    new Player(1),
    new Player(2)
]

let GAME = new Game();

function alertPlayer(player, alert){
    executeOneFunction(player, "alertPlayer", alert)
}

function executeOneFunction(socket, func, params={}){
    socket.send(JSON.stringify({
        type: "execute_function",
        function: func,
        params: params
    }));
}

function executeFunction(func, params={}) {
    emitEvent({
        type: "execute_function",
        function: func,
        params: params
    })
}

function logEvent(message) {
    messageHistory += "<p>[Server]: " + message + "</p>"
    emitEvent({
        type: "log_entry",
        message: messageHistory
    });
}

function emitEvent(content){
    server.clients.forEach((client) => {
        if (client.readyState == 1) {
            client.send(JSON.stringify(content));
        }
    });
}

async function endOfTurn(socket, playerId, slot, slotOpposing){
    if (GAME.board[slot].owner != playerId) return;
    let slotAttacks = [];
    if (GAME.board[slot].owner == playerId && GAME.board[slot].card.sigils.includes('doubleStrike')){
        slotAttacks.push(slotOpposing);
        slotAttacks.push(slotOpposing);
    } else if (GAME.board[slot].owner == playerId && (GAME.board[slot].card.sigils.includes('bistrike') || GAME.board[slot].card.sigils.includes('tristrike'))){
        if (playerId == 1 && slotOpposing - 1 > 3){
            slotAttacks.push(slotOpposing - 1);
        }
        if (playerId == 2 && slotOpposing - 1 > -1){
            slotAttacks.push(slotOpposing - 1);            
        }
        if (playerId == 1 && slotOpposing + 1 < 8){
            slotAttacks.push(slotOpposing + 1);
        }
        if (playerId == 2 && slotOpposing + 1 < 4){
            slotAttacks.push(slotOpposing + 1);          
        }
        if (GAME.board[slot].card.sigils.includes('tristrike')){
            slotAttacks.push(slotOpposing)
        }
    } else {
        slotAttacks.push(slotOpposing);
    }
    for (let i = 0; i < slotAttacks.length; i++){
        let attack = GAME.board[slot].card.attack;
        if (attack == "X"){
            attack = 0;
            if (GAME.board[slot].card.sigils.includes('ant')){
                let first = playerId == 1 ? 0 : 4;
                let second = playerId == 1 ? 4 : 8;
                for (let j = first; j < second; j++){
                    if (GAME.board[j].owner == playerId && GAME.board[j].card.sigils.includes('ant')){
                        attack++;
                    }
                }
            }
        }
        if (GAME.board[slotOpposing].owner && GAME.board[slotOpposing].card.sigils.includes('stinky')) {
            attack = Math.max(0, attack - 1);
            logEvent(`<c2>${GAME.board[slotOpposing].card.name}</c> <c0>lowered</c> the opposing creature's attack!`);
        }
        if (((playerId == 1 && slot + 1 < 4) || (playerId == 2 && slot + 1 < 8)) && GAME.board[slot + 1].owner && GAME.board[slot + 1].card.sigils.includes('leader')) {
            attack += 1;
            logEvent(`<c2>${GAME.board[slotOpposing].card.name}</c> <c1>buffed</c> the creature's attack!`);
        }
        if (((playerId == 1 && slot - 1 > - 1) || (playerId == 2 && slot - 1 > 3)) && GAME.board[slot - 1].owner && GAME.board[slot - 1].card.sigils.includes('leader')) {
            attack += 1;
            logEvent(`<c2>${GAME.board[slotOpposing].card.name}</c> <c1>buffed</c> the creature's attack!`);
        }
        if (GAME.board[slot].owner == playerId && attack > 0 && GAME.board[slotAttacks[i]].owner != 3 - playerId){
            makeAttackDirectly(socket, slot, attack);
        } else if (GAME.board[slot].owner == playerId && attack > 0 && GAME.board[slotAttacks[i]].owner == 3 - playerId){
            if (GAME.board[slot].card.sigils.includes('airborne')){
                if (!GAME.board[slotAttacks[i]].card.sigils.includes('leap')){
                    logEvent(`<c2>${GAME.board[slot].card.name}</c> flown over the opposing card!`);
                    makeAttackDirectly(socket, slot, attack);
                } else {
                    logEvent(`<c2>${GAME.board[slot].card.name}</c> tried to fly over the opposing card, but <c3>${GAME.board[slotAttacks[i]].card.name}</c> blocked!`);
                    makeAttack(socket, slot, slotAttacks[i], attack);
                }
            } else {
                makeAttack(socket, slot, slotAttacks[i], attack);
            }
        } else {
            return;
        }
        await sleep(450);
    }
}

function getStartingCards(playerId){
    let startingCards = [];
    startingCards.push(PLAYERS[playerId].deck.splice(Math.floor(Math.random() * PLAYERS[playerId].deck.length), 1)[0]);
    startingCards.push(PLAYERS[playerId].deck.splice(Math.floor(Math.random() * PLAYERS[playerId].deck.length), 1)[0]);
    let flag = false;
    startingCards.forEach(el => {
        console.log(el)
        if (el.cost.type == "free" || (el.cost.type == "blood" && el.cost.amount == 1) || (el.cost.type == "energy" && el.cost.amount == 1)){
            flag = true;
        }
    })
    if (flag){
        startingCards.push(PLAYERS[playerId].deck.splice(Math.floor(Math.random() * PLAYERS[playerId].deck.length), 1)[0]);
    } else {
        let possibles = PLAYERS[playerId].deck.filter(f => f.cost.type == "free" || (f.cost.type == "blood" && f.cost.amount == 1) || (f.cost.type == "energy" && f.cost.amount == 1));
        console.log(possibles);
        console.log("THAT WAS THE POSSIBLE DECK");
        let chosen = possibles.splice(Math.floor(Math.random() * possibles.length), 1)[0];
        let found = false;
        for (let i = 0; i < PLAYERS[playerId].deck.length; i++){
            if (JSON.stringify(PLAYERS[playerId].deck[i]) == JSON.stringify(chosen) && !found){
                startingCards.push(PLAYERS[playerId].deck.splice(i, 1)[0]);
                found = true;
            }
        }
        if (!found) startingCards.push(PLAYERS[playerId].deck.splice(Math.floor(Math.random() * PLAYERS[playerId].deck.length), 1)[0]);
    }
    startingCards.push(PLAYERS[playerId].sideDeck.splice(Math.floor(Math.random() * PLAYERS[playerId].sideDeck.length), 1)[0]);
    return startingCards;
}

function evalSideDeck(info){
    let newDeck = [];
    info.forEach(el => {
        newDeck.push(new Card(el));
    })
    return newDeck;
}

function getRatio(array){
    let normal = 0;
    let sq = 0;
    array.forEach(el => {
        if (el.cardId == "squirrel" || el.cardId == "vessel" || el.cardId == "skeleton"){
            sq++;
        } else {
            normal++;
        }
    })
    return [normal, sq];
}

function removeFromHand(playerId, cardId){
    for (let i = 0; i < PLAYERS[playerId].hand.length; i++){
        if (PLAYERS[playerId].hand[i].cardId == cardId){
            console.log(PLAYERS[playerId].hand.splice(i, 1));
            return;
        }
    }
}

function updateCardsInHands(){
    server.clients.forEach(socket => {
        socket.send(JSON.stringify({
            type: "execute_function",
            function: "createEnemyViev",
            params: getRatio(PLAYERS[2 - socket.id].hand)
        }))
    })
}

function removeCard(slotId){
    GAME.board[slotId] = new Slot(slotId);
    executeFunction("removeCard", {
        slot: slotId,
        board: GAME.board
    });
}

function cardDeath(socket, slotId, sacrifice=false){
    let ref = GAME.board[slotId]
    if (ref.card.sigils.includes('boneKing')){
        PLAYERS[ref.owner - 1].resources.bones += 4;
        logEvent(`The <c2>${ref.card.name}</c> gave more bones than a normal card`);
    } else {
        PLAYERS[ref.owner - 1].resources.bones += 1;
    }
    if (ref.card.sigils.includes('noKill')){
        PLAYERS[ref.owner - 1].hand.push(new Card(ref.card.cardId));
        executeOneFunction(socket, "drawCard", new Card(ref.card.cardId));
        updateCardsInHands();
        logEvent(`The <c2>${ref.card.name}</c> refused to <c0>die</c> and returned to the owner's hand`);
    }
    if(sacrifice){
        executeFunction("playSound", "sacrifice_default")
    } else {
        executeFunction("playSound", "card_death")
    }
    removeCard(slotId);
    executeOneFunction(socket, "updateResources", PLAYERS[socket.id - 1].resources);
}

function makeAttack(socket, slotId, attackedSlot, attack){
    let cardId = GAME.board[attackedSlot].card.cardId;
    let defence = GAME.board[attackedSlot].card.defence;
    let defenceAtk = GAME.board[attackedSlot].card.attack;
    let remainingHp = Math.max(0, defence - attack);
    if (GAME.board[slotId].card.sigils.includes('deathTouch')){
        remainingHp = 0;
        logEvent(`<c2>${GAME.board[attackedSlot].card.name}</c> <c0>perished</c> from the death touch!`);
    }
    executeFunction("animateAttack", slotId);
    if (remainingHp == 0){
        cardDeath(PLAYERS[2 - socket.id].socket, attackedSlot);
        executeFunction("playSound", "card_attack_creature")
    } else {
        let newCard = new Card(cardId);
        newCard.attack = defenceAtk;
        newCard.defence = defence - attack;
        swapCard(attackedSlot, newCard, 3 - socket.id);
        executeFunction("playSound", "card_attack_damage")
    }
}

function drawCard(socket, cardId){
    PLAYERS[socket.id - 1].hand.push(new Card(cardId));
    executeOneFunction(socket, "drawCard", new Card(cardId));
    updateCardsInHands()
}

function processPlacing(socket, card){
    if (card.sigils.includes('antSpawner')){
        drawCard(socket, "ant");
    }
}

async function transformCard(slotId){
    let newCard = {};
    if (GAME.board[slotId].card.cardId == "wolfCub"){
        newCard = new Card("wolf");
        newCard.defence = 1 + GAME.board[slotId].card.defence;
    } else if (GAME.board[slotId].card.cardId == "ravenEgg"){
        newCard = new Card("raven");
        newCard.defence = 1 + GAME.board[slotId].card.defence;
    }
    console.log(newCard);
    console.log(GAME.board[slotId].card.cardId);
    console.log(GAME.board[slotId].card.cardId == "ravenEgg");
    logEvent(`<c2>${GAME.board[slotId].card.cardId}</c> transformed into <c3>${newCard.name}</c>`)
    swapCard(slotId, newCard, GAME.board[slotId].owner);
    executeFunction("playSound", "transform")
    await sleep(200);
}

function placeCard(slotId, card, owner){
    GAME.board[slotId].owner = owner;
    GAME.board[slotId].card = card;
    executeFunction("placeCard", {
        slot: slotId,
        card: card,
        board: GAME.board
    })
}

function swapCard(slotId, cardToSwap, owner){
    removeCard(slotId);
    placeCard(slotId, cardToSwap, owner);
}

function makeAttackDirectly(socket, slotId, attack){
    if (socket.id == 1){
        GAME.hp += attack;
    } else {
        GAME.hp -= attack;
    }
    executeFunction("animateAttack", slotId);
    executeFunction("dealDamage", GAME.hp);
    executeFunction("playSound", "card_attack_directly");
}

function managePlayers(socket, currentUser){
    let playerId = null;
    if (PLAYERS[0].status == "free"){
        playerId = 0;
    } else if (PLAYERS[1].status == "free"){
        playerId = 1;
    } else {
        socket.id = null;
        socket.isConnected = false;
        socket.send(JSON.stringify({
            type: "failed_connection",
            message: "full_server"
        }))
        return;
    };
    socket.id = playerId + 1;
    socket.isConnected = true;
    PLAYERS[playerId].status = "taken";
    console.log("Player " + (playerId + 1) +  " reserved!");
    for(let i = 0; i < dataHolder.length; i++){
        let sideDeckInfo = JSON.parse(fs.readFileSync("assets/data/side_decks.json", "utf-8"));
        if (dataHolder[i].username == currentUser){
            PLAYERS[playerId].deck = dataHolder[i].deck;
            PLAYERS[playerId].sideDeck = evalSideDeck(sideDeckInfo[dataHolder[i].sideDeck]);
            PLAYERS[playerId].username = dataHolder[i].username;
            PLAYERS[playerId].hand = getStartingCards(playerId)
        }
    }
    PLAYERS[playerId].socket = socket;
    socket.send(JSON.stringify({
        type: "login_response",
        playerData: PLAYERS[playerId]
    }))
    logEvent(PLAYERS[playerId].username + " <c1>has connected!</c>")
    if (playerId == 1 && !GAME.inProgress){
        GAME.inProgress = true;
        logEvent("The game has started!");
        executeFunction("beginGame", GAME.board);
        PLAYERS.forEach(player => {
            player.socket.send(JSON.stringify({
                type: "execute_function",
                function: "drawCards",
                params: player.hand
            }));
            executeOneFunction(player.socket, "updateResources", PLAYERS[player.id - 1].resources);
        })
        updateCardsInHands();
    }
    console.log(PLAYERS);
}

const server = new WebSocket.Server({
    host: "26.27.129.35",
    port: 4771
});

console.log("Starting connection.")
server.on("connection", async (socket) => {
    console.log('Client connected!')
    socket.isConnected = false;
    socket.on("message", async (message) => {
        try{
            let data = JSON.parse(message.toString());
            if (data.type == "request"){
                if(data.request == "card_data"){
                    socket.send(JSON.stringify({
                        type: "request_response",
                        request: data.request,
                        data: cardStats
                    }));
                } else if (data.request == "sigil_data"){
                    socket.send(JSON.stringify({
                        type: "request_response",
                        request: data.request,
                        data: sigilDesc
                    }))
                }
            } else if (data.type == "data_transfer"){
                let prepData = {
                    deck: data.deck,
                    sideDeck: data.sideDeck,
                    username: data.username
                }
                if (dataHolder.length >= 2){
                    dataHolder[0] = dataHolder[1];
                    dataHolder[1] = prepData;
                } else {
                    dataHolder.push(prepData);
                }
            } else if (data.type == "login"){
                let currentUser = data.username;
                managePlayers(socket, currentUser);
            } else if (data.type == "turn_action"){
                if (socket.id != GAME.currentPlayer) {
                    executeOneFunction(socket, "alertPlayer", "It's not your turn!");
                    return;
                };
                if (!GAME.hasDrawn && GAME.turn != 1 && data.action != "draw_card") {
                    executeOneFunction(socket, "alertPlayer", "At the beggining of your turn, you must draw a card!");
                    return;
                };
                if (data.action == "place_card"){
                    if (data.card.cost.type != "free"){
                        if (data.card.cost.type == "bones" && data.card.cost.amount <= PLAYERS[socket.id - 1].resources.bones){
                            PLAYERS[socket.id - 1].resources.bones -= data.card.cost.amount;
                            executeOneFunction(socket, "updateResources", PLAYERS[socket.id - 1].resources);
                        } else if (data.card.cost.type == "blood" && data.card.cost.amount <= PLAYERS[socket.id - 1].resources.blood){
                            PLAYERS[socket.id - 1].resources.blood -= data.card.cost.amount;
                            console.log(PLAYERS[socket.id - 1].resources.blood);
                            executeOneFunction(socket, "updateResources", PLAYERS[socket.id - 1].resources);
                        } else if (data.card.cost.type == "energy" && data.card.cost.amount <= PLAYERS[socket.id - 1].resources.energy) { 
                            PLAYERS[socket.id - 1].resources.energy -= data.card.cost.amount;
                            console.log(PLAYERS[socket.id - 1].resources.energy);
                            executeOneFunction(socket, "updateResources", PLAYERS[socket.id - 1].resources);
                        } else if (data.card.cost.type == "mox"){
                            if (data.card.cost.idx[0] && !PLAYERS[socket.id - 1].resources.mox[0]){
                                return;
                            }
                            if (data.card.cost.idx[1] && !PLAYERS[socket.id - 1].resources.mox[1]) {
                                return;
                            }
                            if (data.card.cost.idx[2] && !PLAYERS[socket.id - 1].resources.mox[2]){
                                    return;
                            }
                        } else {
                            return;
                        }
                    }
                    console.log(data.slot);
                    if ((socket.id == 1 && [0, 1, 2, 3].includes(data.slot)) || (socket.id == 2 && [4, 5, 6, 7].includes(data.slot))){
                        let flag = false;
                        PLAYERS[socket.id - 1].hand.forEach(card => {
                            if (card.cardId == data.card.cardId){
                                flag = true;
                            }
                        })
                        if (flag){
                            console.log(GAME.board[data.slot])
                            placeCard(data.slot, data.card, socket.id);
                            removeFromHand(socket.id - 1, data.card.cardId);
                            executeOneFunction(socket, "removeFromHand", data.card.cardId);
                            updateCardsInHands();
                            processPlacing(socket, data.card);
                        }
                    }
                } else if (data.action == "ring_bell"){
                    if (socket.id == 1){
                        GAME.currentPlayer = 0;
                        for(let i = 0; i < 4; i++){
                            await endOfTurn(socket, 1, i, i + 4);
                        }
                        if (GAME.hp >= 5){
                            logEvent(`<c1>${PLAYERS[0].username} has won!</c>`);
                            await sleep(3000);
                            executeFunction("endGame", "");
                            GAME = new Game();
                            PLAYERS = [new Player(1), new Player(2)];
                            dataHolder = [];
                            return;
                        }
                        for(let i = 0; i < 4; i++){
                            if (GAME.board[i + 4].owner == 1 && GAME.board[i + 4].card.sigils.includes('fledgeling')){
                                await transformCard(i + 4);
                            }
                        }
                        GAME.currentPlayer = 2;
                    } else {
                        GAME.currentPlayer = 0;
                        for(let i = 4; i < 8; i++){
                            await endOfTurn(socket, 2, i, i - 4);
                        }
                        if (GAME.hp <= -5){
                            logEvent(`<c1>${PLAYERS[1].username} has won!</c>`);
                            await sleep(3000);
                            executeFunction("endGame", "");
                            GAME = new Game();
                            PLAYERS = [new Player(1), new Player(2)];
                            dataHolder = [];
                            return;
                        }
                        for(let i = 4; i < 8; i++){
                            if (GAME.board[i - 4].owner == 1 && GAME.board[i - 4].card.sigils.includes('fledgeling')){
                                await transformCard(i - 4)
                            }
                        }
                        GAME.turn++;
                        executeFunction("updateTurn", GAME.turn);
                        PLAYERS.forEach(player => {
                            player.resources.energy = Math.min(6, GAME.turn);
                            player.resources.blood = 0;
                            executeOneFunction(player.socket, "updateResources", PLAYERS[player.id - 1].resources);
                        })
                        GAME.currentPlayer = 1;
                    }
                    executeFunction("playSound", "bell");
                    GAME.hasDrawn = false;
                    if (PLAYERS[GAME.currentPlayer - 1].deck.length == 0 && PLAYERS[GAME.currentPlayer - 1].sideDeck.length == 0){
                        GAME.hasDrawn = true;
                    }
                    logEvent("Turn ended. <c1>" + PLAYERS[GAME.currentPlayer - 1].username + "</c> turn");
                } else if (data.action == "sacrifice_card"){
                    if (GAME.board[data.slotId].owner == socket.id){
                        console.log(GAME.board[data.slotId].card.cardId)
                        if (GAME.board[data.slotId].card.cardId == data.cardId && !GAME.board[data.slotId].card.terrain){
                            let bloodGain = 0;
                            if (GAME.board[data.slotId].card.sigils.includes('worthy')){
                                bloodGain = 3;
                            } else {
                                bloodGain = 1;
                            }
                            cardDeath(socket, data.slotId, true);
                            console.log("removing a card");
                            PLAYERS[socket.id - 1].resources.blood = Math.min(4, PLAYERS[socket.id - 1].resources.blood + bloodGain);
                            executeOneFunction(socket, "updateResources", PLAYERS[socket.id - 1].resources);
                        }
                    }
                } else if (data.action == "draw_card"){
                    if (GAME.hasDrawn) {
                        executeOneFunction(socket, "alertPlayer", "You have already drawn a card!");
                        return;
                    }
                    if (GAME.turn == 1){
                        alertPlayer(socket, "You can't draw cards on the first turn!");
                        return;
                    }
                    let player = PLAYERS[socket.id - 1]
                    if (data.deck == "normal_deck"){
                        if (player.deck.length == 0){
                            alertPlayer(socket, "This deck is empty")
                            return;
                        }
                        let chosenCard = player.deck.splice(Math.floor(Math.random() * player.deck.length), 1)[0]
                        player.hand.push(chosenCard);
                        executeOneFunction(socket, "drawCard", chosenCard);
                    } else {
                        if (player.sideDeck.length == 0){
                            alertPlayer(socket, "This deck is empty")
                            return;
                        }
                        let chosenCard = player.sideDeck.splice(Math.floor(Math.random() * player.sideDeck.length), 1)[0]
                        player.hand.push(chosenCard);
                        executeOneFunction(socket, "drawCard", chosenCard);
                    }
                    GAME.hasDrawn = true;
                    executeOneFunction(socket, "updateDeckNumbers", {
                        deck: player.deck.length,
                        sideDeck: player.sideDeck.length
                    });
                    updateCardsInHands();
                }
            }
        } catch (e) {
            console.log(e);
        }
    })

    socket.on('close', () => {
        if (socket.isConnected){
            PLAYERS[socket.id - 1].status = "free";
            console.log("Disconnected player ", socket.id)
            logEvent(PLAYERS[socket.id - 1].username + " <c0>disconnected</c>")
        } else {
            console.log("Client disconnected!");
        }
    })
});