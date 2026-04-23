// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract PharmaInventory {
    address public owner;
    uint256 public medicineCount = 0;

    struct Medicine {
        uint256 id;
        string name;
        string batchNumber;
        string manufacturer;
        uint256 price;
        uint256 quantity;
        string expiryDate;
        bool isExpired;
    }

    mapping(uint256 => Medicine) public medicines;

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can perform this action");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function addMedicine(
        string memory _name,
        string memory _batchNumber,
        string memory _manufacturer,
        uint256 _price,
        uint256 _quantity,
        string memory _expiryDate
    ) public onlyOwner {
        medicineCount++;

        medicines[medicineCount] = Medicine(
            medicineCount,
            _name,
            _batchNumber,
            _manufacturer,
            _price,
            _quantity,
            _expiryDate,
            false
        );
    }

    function updateStock(uint256 _id, uint256 _newQuantity) public onlyOwner {
        require(_id > 0 && _id <= medicineCount, "Invalid medicine ID");
        medicines[_id].quantity = _newQuantity;
    }

    function updateMedicine(
        uint256 _id,
        string memory _name,
        string memory _batchNumber,
        string memory _manufacturer,
        uint256 _price,
        uint256 _quantity,
        string memory _expiryDate
    ) public onlyOwner {
        require(_id > 0 && _id <= medicineCount, "Invalid medicine ID");

        Medicine storage medicine = medicines[_id];
        medicine.name = _name;
        medicine.batchNumber = _batchNumber;
        medicine.manufacturer = _manufacturer;
        medicine.price = _price;
        medicine.quantity = _quantity;
        medicine.expiryDate = _expiryDate;
    }

    function markAsExpired(uint256 _id) public onlyOwner {
        require(_id > 0 && _id <= medicineCount, "Invalid medicine ID");
        medicines[_id].isExpired = true;
    }

    function getAllMedicines() public view returns (Medicine[] memory) {
        Medicine[] memory allMedicines = new Medicine[](medicineCount);

        for (uint256 i = 1; i <= medicineCount; i++) {
            allMedicines[i - 1] = medicines[i];
        }

        return allMedicines;
    }
}