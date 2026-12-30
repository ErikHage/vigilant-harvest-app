// What can be logged, and scheduled: one list for both, so that the names match. The names are what is
// saved, so renaming one needs the saved ones renamed too. Each type has the general products first,
// then the brands.

const activityTypes = [
    {
        id: 1,
        name: 'Fertilize',
        subTypes: [
            {
                id: 1,
                name: 'Bone Meal',
            },
            {
                id: 2,
                name: 'Blood Meal',
            },
            {
                id: 3,
                name: 'Fish Emulsion',
            },
            {
                id: 4,
                name: 'Worm Castings',
            },
            {
                id: 5,
                name: 'Calcium/Magnesium Supplement',
            },
            {
                id: 6,
                name: 'Water Soluble All Purpose',
            },
            {
                id: 7,
                name: 'Granular Slow Release',
            },
            {
                id: 8,
                name: 'Miracle Grow',
            },
            {
                id: 9,
                name: 'CalMag',
            },
            {
                id: 10,
                name: 'Trifecta +',
            },
            {
                id: 11,
                name: 'Crab and Lobster Shell Meal',
            },
            {
                id: 12,
                name: 'True Organic Liquid All Purpose',
            },
            {
                id: 13,
                name: 'Sulphur',
            },
            {
                id: 14,
                name: 'Azomite',
            },
            {
                id: 15,
                name: 'True Organic Tomato & Vegetable',
            },
            {
                id: 16,
                name: 'Combo',
            },
        ],
    },
    {
        id: 2,
        name: 'Treatment',
        subTypes: [
            {
                id: 1,
                name: 'Fungicide',
            },
            {
                id: 2,
                name: 'BT Thuricide',
            },
            {
                id: 3,
                name: 'Neem Oil',
            },
            {
                id: 4,
                name: 'Copper Fungicide',
            },
            {
                id: 5,
                name: 'Insecticidal Soap',
            },
            {
                id: 6,
                name: 'Captain Jack Dead Bug',
            },
        ]
    },
    {
        id: 3,
        name: 'Soil Amendment',
        subTypes: [
            {
                id: 1,
                name: 'Compost',
            },
            {
                id: 2,
                name: 'Sulphur',
            },
            {
                id: 3,
                name: 'Mulch',
            }
        ],
    },
    {
        id: 4,
        name: 'Action',
        subTypes: [
            {
                id: 1,
                name: 'Prune',
            }
        ],
    },
    {
        id: 5,
        name: 'Test',
        subTypes: [
            {
                id: 1,
                name: 'Soil pH',
            }
        ],
    }
];

export default {
    activityTypes
}
