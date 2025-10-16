let slots = document.querySelectorAll('.slot');
let logs = document.getElementById('logs');
let deckLeft = document.getElementById('normalDeck');
let sideDeckLeft = document.getElementById('sideDeck');
let knife = document.getElementById('knife');

let myCards = document.getElementById('myCards');
let enemyCards = document.getElementById('enemyCards');

let deckLeftCount = document.getElementById("normalDeck")
let sideDeckLeftCount = document.getElementById("sideDeck")

let MyId = 0;
let currentHand = [];
let selectedCard = null;
let selectedCardObject = null;
let mySlots = [];
let currentBoard = [];
let resources = {};
let sacificeMode = false;
let HP = 0;

let gameFunctions = {
    beginGame(arg){
        document.getElementById('blocker').remove();
        currentBoard = arg;
        slots.forEach(slot => {
            slot.addEventListener('click', askToPlaceCard);
        })
    },
    drawCard(arg){
        console.log(arg)
        let newCard = createCard(arg.cardId)
        newCard.addEventListener('click', () => {
            if (cardStats[arg.cardId].cost.type == "blood"){
                if (resources.blood < cardStats[arg.cardId].cost.amount){
                    makeGlitch();
                    return;
                }
            } else if (cardStats[arg.cardId].cost.type == "bones"){
                if (resources.bones < cardStats[arg.cardId].cost.amount){
                    makeGlitch();
                    return;
                }
            }
            if (selectedCard == null){
                selectedCard = new Card(arg.cardId);
                selectedCardObject = newCard;
                selectedCardObject.classList.add("selected");
                console.log(selectedCard);
            } else {
                if (selectedCardObject == newCard) {
                    selectedCard = null;
                    selectedCardObject.classList.remove("selected");
                    selectedCardObject = null;
                    console.log(selectedCard);
                } else {
                    selectedCard = new Card(arg.cardId);
                    selectedCardObject.classList.remove("selected");
                    selectedCardObject = newCard;
                    selectedCardObject.classList.add("selected");
                    console.log(selectedCard);
                }
            }
        })
        newCard.addEventListener('mouseover', () => { 
            playsound("card_" + (Math.floor(Math.random() * 5) + 1));
        })
        currentHand.push(newCard);
        this.refreshHandView();
    },
    drawCards(args){
        gameFunctions.drawCard(args[0]);
        if (args.length > 1){
            setTimeout(() => {
                gameFunctions.drawCards(args.splice(1));
            }, 200)
        }
    },
    refreshHandView(arg) {
        myCards.innerHTML = "";
        let procent = 60 / currentHand.length + 1;
        let total = 0;
        currentHand.forEach(card => {
            card.style.left = total + "%"
            total += procent;
            myCards.appendChild(card);
        })
    },
    createEnemyViev(arg){
        let tempArr = [];
        for (let i = 0; i < arg[0]; i++){
            tempArr.push(createCardReverse("normal_back"));
        }
        for (let i = 0; i < arg[1]; i++){
            tempArr.push(createCardReverse("squirrel_back"));
        }
        enemyCards.innerHTML = "";
        let procent = 70 / (arg[0] + arg[1]);
        let total = 0;
        tempArr.forEach(el => {
            el.style.left = total + "%"
            total += procent;
            enemyCards.appendChild(el);
        })
    },
    placeCard(arg){
        let card = createCardArgs(arg.card.cardId, arg.card.attack, arg.card.defence);
        let targetSlot = document.getElementById('slot' + arg.slot);
        currentBoard = arg.board;
        if (arg.card.cost.type == "energy"){
            playsound("disk_card_tap_" + (Math.floor(Math.random() * 2) + 1));
        } else {
            playsound("card_" + (Math.floor(Math.random() * 5) + 1))
        }
        targetSlot.appendChild(card);
    },
    removeFromHand(arg){
        for (let i = 0; i < currentHand.length; i++){
            if (currentHand[i].dataset.cardId == arg){
                console.log(currentHand[i].remove());
                currentHand.splice(i, 1);
                this.refreshHandView();
                return;
            }
        }
    },
    updateResources(arg){
        let mox = document.getElementById('moxCount').children;
        let energies = document.querySelectorAll('.energy');
        let bones = document.getElementById('boneNumber');
        let blood = document.querySelectorAll('.bloodIndicator');
        for (let i = 0; i < 3; i++){
            if (arg.mox[i]){
                mox[i].src = `assets/board/${mox[i].id.substring(0, mox[i].id.length - 3)}_mox.png`;
            } else {
                mox[i].src = `assets/board/${mox[i].id.substring(0, mox[i].id.length - 3)}_mox_disabled.png`;
            }
        }
        energies.forEach(el => el.classList.remove('enabled'));
        for (let i = 0; i < 6; i++){
            if (i < arg.energy){
                energies[i].classList.add("enabled");
            }
        }
        bones.textContent = arg.bones;
        blood.forEach(el => {
            el.classList.remove('active');
        })
        for (let i = 0; i < arg.blood; i++){
            blood[i].classList.add('active');
        }
        resources = arg;
    },
    updateTurn(arg){
        let turnP = document.getElementById("turnP");
        turnP.textContent = `Current turn: ${arg}`;
    },
    updateDeckNumbers(arg){
        deckLeft.textContent = arg.deck;
        sideDeckLeft.textContent = arg.sideDeck;
    },
    removeCard(arg){
        let targetSlot = document.getElementById('slot' + arg.slot);
        currentBoard = arg.board;
        targetSlot.innerHTML = "";
    },
    alertPlayer(arg){
        alert(arg);
    },
    playSound(arg){
        playsound(arg);
    },
    animateAttack(arg){
        let cardToAnimate = slots[arg].children[0];
        if (MyId == 1) cardToAnimate = slots[[4, 5, 6, 7, 0, 1, 2, 3][arg]].children[0];
        cardToAnimate.animate(
            [
                {transform: "translateY(0)"},
                {transform: "translateY(-30%)"},
                {transform: "translateY(0)"}
            ],
            {
                easing: "ease-in-out",
                duration: 500,
                iterations: 1
            }
        )
    },
    dealDamage(arg){
        if (MyId == 2) arg = -arg;
        HP = arg;
        let arrow = document.getElementById('arrow');
        arrow.style.left = ((Math.max(Math.min(HP, 5), -5) + 5) * 10) + '%';
    },
    endGame(arg){
        document.location.href = "http://" + localStorage.getItem("inscryptionUrl") + "/client/deck.html";
    }
}

window.addEventListener('beforeunload', () => {
    event.preventDefault();
    event.returnValue = "";
})

function makeGlitch(times=5, energy=false){
    if (times <= 0) return;
    if (energy){
        playsound("glitch_energy");
    } else {
        playsound("glitch");
    }
    for(let i = 0; i < times; i++){
        let glitch = document.createElement('div');
        glitch.classList.add('glitch');
        glitch.style.top = Math.floor(Math.random()*100) + "vw";
        glitch.style.left = Math.floor(Math.random()*100) + "vh";
        glitch.style.width = Math.floor(Math.random()*300) + "px";
        glitch.style.height = Math.floor(Math.random()*300) + "px";
        document.body.appendChild(glitch);
        setTimeout(() => glitch.remove(), 100);
    }
    setTimeout(() => {
        makeGlitch(times - 1, energy);
    }, 100)
}

function init(){
    document.getElementById('blocker').textContent = "waiting for other player";
    document.getElementById('blocker').style.backgroundColor = "rgba(81, 81, 81, 0.5)"
    slots.forEach(el => {
        el.classList.add('empty')
    })
    connection.send(JSON.stringify({
        type: "login",
        username: localStorage.getItem('inscryptionUsername')
    }))
}

function localConnHandler(data) {
    if (data.type == "login_response"){
        loginResponse(data.playerData);
    } else if (data.type == "log_entry"){
        log(data.message);
        logs.scrollTop = logs.scrollHeight;
    } else if (data.type == "execute_function"){
        gameFunctions[data.function](data.params);
    }
}

function log(message){
    message = message.replaceAll("<c0>", '<span style="color: red">');
    message = message.replaceAll("<c1>", '<span style="color: green">');
    message = message.replaceAll("<c2>", '<span style="color: blue">');
    message = message.replaceAll("<c3>", '<span style="color: gold">');
    message = message.replaceAll("</c>", '</span>');
    logs.innerHTML = message;
}

let player1layout = [4, 5, 6, 7, 0, 1, 2, 3]
let player2layout = [0, 1, 2, 3, 4, 5, 6, 7]

function loginResponse(data){
    console.log(data);
    deckLeft.textContent = data.deck.length;
    sideDeckLeft.textContent = data.sideDeck.length;
    MyId = data.id;
    for (let i = 0; i < slots.length; i++){
        if (data.id == 1){
            slots[i].id = "slot" + player1layout[i];
        } else {
            slots[i].id = "slot" + player2layout[i];
        }
    }
    if (data.id == 1){
        mySlots = [0, 1, 2, 3];
    } else {
        mySlots = [4, 5, 6, 7];
    };
}

function toggleSacrificeMode(){
    let sacificeKnife = document.getElementById('sacrifice');
    if (!sacificeMode){
        sacificeKnife.style.display = "block";
        sacificeMode = true;
    } else {
        sacificeKnife.style.display = "none"
        sacificeMode = false;
    }
}

window.addEventListener('mousemove', () => {
    let sacificeKnife = document.getElementById('sacrifice');
    sacificeKnife.style.top = event.clientY - 68 + 'px';
    sacificeKnife.style.left = event.clientX - 32 + 'px';
})

function askToPlaceCard() {
    let slotId = parseInt(event.currentTarget.id.substring(4));
    if (sacificeMode && currentBoard[slotId].owner == MyId) {
        if (!currentBoard[slotId].card.terrain){
            connection.send(JSON.stringify({
                type: "turn_action",
                action: "sacrifice_card",
                slotId: slotId,
                cardId: currentBoard[slotId].card.cardId
            }));
            toggleSacrificeMode();
        } else {
            makeGlitch()
        }
    }
    if (selectedCard == null) return;
    console.log(slotId);
    if (selectedCard.cost.type == "free"){
        connection.send(JSON.stringify({
            type: "turn_action",
            action: "place_card",
            slot: slotId,
            card: selectedCard
        }))
    } else if (selectedCard.cost.type == "blood"){
        if (resources.blood >= selectedCard.cost.amount){
            connection.send(JSON.stringify({
                type: "turn_action",
                action: "place_card",
                slot: slotId,
                card: selectedCard
            }))
        } else {
            makeGlitch()
        }
    } else if (selectedCard.cost.type == "bones"){
        if (resources.bones >= selectedCard.cost.amount){
            connection.send(JSON.stringify({
                type: "turn_action",
                action: "place_card",
                slot: slotId,
                card: selectedCard
            }))
        } else {
            makeGlitch()
        }
    }
    //FIXME: Add energy card glitches
    selectedCard = null;
    selectedCardObject.classList.remove("selected");
    selectedCardObject = null;
    console.log(selectedCard);
}

document.getElementById("bell").addEventListener('click', () => {
    connection.send(JSON.stringify({
        type: "turn_action",
        action: "ring_bell"
    }))
})

document.addEventListener('keydown', () => {
    if (event.key == " "){
        connection.send(JSON.stringify({
            type: "turn_action",
            action: "ring_bell"
        }))
    } else if (event.key == "Shift"){
        toggleSacrificeMode()
    }
})

knife.addEventListener('click', () => {
    toggleSacrificeMode();
})

deckLeftCount.addEventListener('click', () => {
    connection.send(JSON.stringify({
        type: "turn_action",
        action: "draw_card",
        deck: "normal_deck"
    }))
})

sideDeckLeftCount.addEventListener('click', () => {
    connection.send(JSON.stringify({
        type: "turn_action",
        action: "draw_card",
        deck: "side_deck"
    }))
})