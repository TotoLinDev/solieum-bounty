// Exercise the actual generated Solana handler with in-memory accounts.
// No keypairs, network connection, transaction signatures or funds are used.
use borsh::BorshDeserialize;
use solana_program::{account_info::AccountInfo, pubkey::Pubkey};
use studylog::{process, Instruction, StudyLogState};

#[test]
fn owner_demo_on_one_state_account() {
    let program = Pubkey::new_unique();
    let signer = Pubkey::new_unique();
    let state_key = Pubkey::new_unique();
    let system = solana_program::system_program::id();
    let (mut payer_lamports, mut state_lamports) = (0, 0);
    let mut empty = [];
    // owner + two u64s + map length + one (pubkey, u64) entry + initialized
    let mut data = [0u8; 32 + 16 + 4 + 40 + 1];
    let accounts = [
        AccountInfo::new(&signer, true, false, &mut payer_lamports, &mut empty, &system, false, 0),
        AccountInfo::new(&state_key, false, true, &mut state_lamports, &mut data, &program, false, 0),
    ];

    let cases = [
        (Instruction::Init, vec![0], 0, 60),
        (Instruction::LogMinutes { minutesToAdd: 30 }, vec![1, 30, 0, 0, 0, 0, 0, 0, 0], 30, 60),
        (Instruction::LogMinutes { minutesToAdd: 15 }, vec![1, 15, 0, 0, 0, 0, 0, 0, 0], 45, 60),
        (Instruction::SetGoal { newGoal: 90 }, vec![2, 90, 0, 0, 0, 0, 0, 0, 0], 45, 90),
    ];
    for (ix, expected_bytes, minutes, goal) in cases {
        let bytes = borsh::to_vec(&ix).unwrap();
        assert_eq!(bytes, expected_bytes);
        process(&program, &accounts, &bytes).unwrap();
        let raw = accounts[1].try_borrow_data().unwrap();
        let state = StudyLogState::deserialize(&mut &raw[..]).unwrap();
        assert!(state.__initialized);
        assert_eq!(state.owner, signer);
        assert_eq!(state.dailyGoal, goal);
        assert_eq!(state.totalMinutes, minutes);
        assert_eq!(state.studyMinutes.get(&signer).copied().unwrap_or(0), minutes);
        println!("In-memory check: total {minutes}, goal {goal}");
    }
}
